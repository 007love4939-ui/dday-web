import {trim50,tag50} from './flair50.js'
import { HEROES } from './data.js'
import { teams, role, pic, esc, keys, $ } from './ui.js'
import { stageMarkup, preview } from './showcase.js'
import { classicSkill } from './classicSkill19.js'
import { voiceLine } from './sfx.js'

const heroes=new Map(HEROES.map(h=>[h.id,h]))
const labels={classic:'Cổ điển',fast:'Đấu nhanh',random:'Ngẫu nhiên',mid:'Một đường',custom:'Tùy chỉnh'}
const titles={pick:'CHỌN TƯỚNG',ban:'CẤM TƯỚNG',reveal:'BỐC THĂM',loading:'ĐỘI HÌNH',countdown:'XUẤT TRẬN'}
const duration={pick:60,ban:20,reveal:5,loading:35,countdown:3}
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').replace(/['’]/g,'')
const iconPath={
 lock:'M7 10V7a5 5 0 0110 0v3 M5 10H19V21H5Z M12 14v3',
 check:'M4 12l5 5L20 6',
 dice:'M2 5L18 2L21 18L5 21Z M7 8l.4 0 M14 6.7l.4 0 M11.4 11.6l.4 0 M8.6 15.9l.4 0 M15.9 14.6l.4 0',
 drop:'M6 9l6 6 6-6',find:'M16 16l5 5 M17.5 10.5a7 7 0 11-14 0a7 7 0 1114 0Z',
 chat:'M3 4h18v13H11l-6 4v-4H3z M7 9h10m-10 4h6',
 send:'M3 3L22 12L3 21L6 12Z M6 12H21',
 shield:'M12 2L21 5Q21 18 12 22Q3 18 3 5Z M12 5v13',
 sword:'M3 21L8 16 M5 12L12 19 M8 13L17 4L21 3L20 8L11 16 M3 19L5 21',
 hp:'M12 21L3 12C-1 5 8 0 12 7C16 0 25 5 21 12Z',
 mp:'M12 2Q5 11 5 15a7 7 0 0014 0Q19 11 12 2Z',
 crown:'M2 6L7 10L12 3L17 10L22 6L19 17H5Z M6 20h12',
 back:'M15 18l-6-6 6-6'
}
const svg=(name,size)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" fill="'+(['hp','mp'].includes(name)?'currentColor':'none')+'" aria-hidden="true"><path d="'+iconPath[name]+'"/></svg>'

function emblems(team){
const mark=(team?`<path d="M15 19L26 9L25 20L36 12L47 20L46 9L57 19L54 47L36 65L18 47Z"/>`:`<path d="M13 16L36 6L59 16L55 45L36 65L17 45Z"/>`)
const crest=`<svg class="p29-crest" viewBox="0 0 72 74"><defs><linearGradient id="p29metal" x2=".28" y2="1"><stop stop-color="#bd8646"/><stop offset=".32" stop-color="#fff1b6"/><stop offset=".58" stop-color="#ad6a25"/><stop offset="1" stop-color="#fff0af"/></linearGradient><linearGradient id="p29cloth" x2="0" y2="1"><stop stop-color="rgb(var(--p29-glow))"/><stop offset="1" stop-color="#090b18"/></linearGradient></defs>
<g stroke="url(#p29metal)" stroke-width="2.2" fill="url(#p29cloth)">${mark}</g>
<g transform="translate(7.2 7.2) scale(.8)" stroke="#f6db9c" stroke-width=".7" fill="none">${mark}</g>
<g fill="url(#p29metal)"><path d="M2 16L16 21L17 36L9 30ZM70 16L56 21L55 36L63 30ZM7 34L17 39L20 48L14 45ZM65 34L55 39L52 48L58 45Z"/>
${team?'<path fill-rule="evenodd" d="M22 28L29 23L36 28L43 23L50 28L47 40L42 42L42 47L37 52L37 43H35V52L30 47V42L25 40Z M25 31L27 37L34 38L32 34Z M47 31L40 34L38 38L45 37Z"/>':'<path d="M36 17L40 30L50 24L44 34L52 36L40 39L36 54L32 39L20 36L28 34L22 24L32 30Z"/><path fill="#145180" d="M36 28L39 35L36 42L33 35Z"/>'}
</g></svg>`
 const stars=Array.from({length:54},(_,i)=>'<i style="--x:'+((i*7919)%99)+'%;--y:'+((i*i*7381)%99)+'%;--s:'+(i%4===0?'3px':'2px')+';--o:'+(.16+(i%7)*.09)+'"></i>').join('')
const rune=`<svg class="p29-rune" viewBox="0 0 440 440" fill="none" stroke="var(--p29-accent)"><circle cx="220" cy="220" r="189" opacity=".7"/><circle cx="220" cy="220" r="186" opacity=".5"/><circle cx="220" cy="220" r="167" opacity=".9"/><circle cx="220" cy="220" r="163" stroke-dasharray="3 5"/><path d="M220 53L365 303L75 303ZM220 387L365 137L75 137Z" opacity=".43"/>${Array.from({length:48},(_,i)=>`<g transform="rotate(${i*7.5} 220 220)">${i%6===0?'<path d="M220 12L227 43L220 66L213 43Z"/><path d="M220 22L223 43L220 55L217 43Z" fill="currentColor"/>':i%2?'<path d="M220 37v12M216 41l4 5 4-5"/>':'<path d="M217 38L223 47M222 36L217 47"/>'}</g>`).join('')}</svg>`

 return {crest,rune,stars}
}

// Own the full pre-match UI for one session. Only the server can advance a phase.
export function initPick29({room,slot,send,toast,onExit}){
 const root=document.createElement('section')
 const me=()=>room.slots.find(s=>s.id===slot)
 const team=me().team,size=room.slots.filter(s=>s.team===team).length
 const mode=room.mode
 root.style.setProperty('--seats',size)
 const {crest,rune,stars}=emblems(team)
 root.id='pick29'
 root.className=team?'p29-dark':'p29-light'
 root.setAttribute('aria-label','Chuẩn bị trận đấu')
 document.body.append(root)
 root.innerHTML=`<div class="p29-frame"><header class="p29-head">
    <div class="p29-brand"><button id="p29-leave" title="Rời trận" aria-label="Rời trận">${svg('back',20)}</button>${crest}<div><strong></strong>
    <div class="p29-meta"><span>${mode==='lan'?'LAN':'Online'}</span><i></i><span>${labels[room.rules]}</span><i></i>${size}v${size}</div></div></div>
    <div class="p29-title"><span></span><b></b><span></span></div>
    <div class="p29-count"><span></span>
    <div class="p29-timer"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="p29-track" cx="50" cy="50" r="40"/><circle class="p29-ring" transform="rotate(-90 50 50)" cx="50" cy="50" r="43"/></svg><b id="p29-time"></b></div></div></header>
  <main class="p29-main">
  <section class="p29-pane p29-team-pane">
    <div class="p29-bar"><h2>Đồng đội</h2><small id="p29-teamcount"></small></div>
    <div class="p29-roster" id="p29-roster"></div></section>
  <section class="p29-pane p29-pool">
    <div class="p29-bar p29-poolbar"><h2><span></span><em></em></h2>
    <div class="p29-filters"><label>${svg('find',17)}<input id="p29-search" type="search" maxlength="36" aria-label="Tìm tướng" placeholder="Tìm tướng…" autocomplete="off"></label><label><select id="p29-role" aria-label="Lọc vai trò"><option value="">Mọi vai trò</option></select></label></div></div>
    <div class="p29-grid" id="p29-grid"></div>
    <div class="p29-legend"><span><b></b>Đang chọn</span><span>${svg('lock',15)}Đã khóa</span><span>${svg('dice',16)}Ngẫu nhiên</span></div></section>
  <section class="p29-detail">
    <div class="p29-theatre">${rune}<div class="p29-dust">${stars}</div>
    <div class="p29-base">${rune}</div>
    <div class="p29-live" id="p29-live"></div></div>
    <div class="p29-profile"><h3 id="p29-name"></h3>
    <div class="p29-description" id="p29-description"></div>
    <div class="p29-stats" id="p29-stats"></div>
    <div class="p29-skills" id="p29-skills"></div><button class="p29-spell" id="p29-spell" type="button" hidden></button></div></section></main>
  <section id="p29-versus" hidden></section>
  <footer class="p29-foot">
    <div class="p29-chat">
    <div class="p29-log" id="p29-log" role="log" aria-live="polite"></div><form class="p29-send" id="p29-form"><b>${svg('chat',20)} Đội</b><input id="p29-message" maxlength="180" autocomplete="off" placeholder="Nhắn cho đồng đội…" aria-label="Tin nhắn cho đồng đội"><button aria-label="Gửi tin">${svg('send',20)}</button></form></div>
    <div class="p29-actions"><button class="p29-random" id="p29-random" type="button">${svg('dice',21)}<span>Ngẫu nhiên</span></button><button class="p29-commit" id="p29-commit" type="button"></button></div></footer>
    <div class="p29-overlay" id="p29-note" hidden>
  <section role="dialog" aria-label="Rời trận"><b>Rời trận?</b><p>Bot sẽ tiếp quản vị trí của bạn.</p><div><button id="p29-stay">Quay lại</button> <button id="p29-quit">Rời trận</button></div></section></div></div>`

 const q=selector=>root.querySelector(selector)
 const grid=$('p29-grid'),input=$('p29-search'),filter=$('p29-role')
 const lock=$('p29-commit'),dice=$('p29-random'),log=$('p29-log'),spell=$('p29-spell')
 const note=$('p29-note'),versus=$('p29-versus')
 let model,current,entries=[],cards=[],deadline=0,offline=false
 const banning=()=>room.phase==='ban'
 const side=()=>banning()?1-team:team
 const captain=()=>room.captains[team]===slot
 const banned=t=>heroes.get(room.bans.find(id=>heroes.get(id)?.team===t))
 const taken=id=>room.bans.includes(id)||room.slots.some(s=>s.id!==slot&&s.locked&&s.hero===id)
 const allowed=()=>!offline && (banning()?captain()&&!banned(side()):room.phase==='pick'&&!me().locked)
 const teammates=t=>room.slots.filter(p=>p.team===t).sort((a,b)=>a.id-b.id)
 q('.p29-brand strong').textContent=teams[team].toUpperCase()
 const history=[]
 function receive(m){
   if(m.type!=='chat'||m.channel!=='team')return
   history.push(m)
   if(history.length>40)history.shift()
   log.innerHTML=history.map(x=>'<p><b>'+esc(x.name)+'</b><span>'+esc(x.text)+'</span></p>').join('')
   log.scrollTop=log.scrollHeight
 }
 $('p29-form').onsubmit=e=>{
   e.preventDefault()
   const field=$('p29-message'),text=field.value.trim()
   if(!text||offline)return
   send({type:'chat',text,channel:'team'})
   field.value=''
   field.focus()
 }
 function people(t,showAll=false){
   return teammates(t).map(p=>{
     const h=heroes.get(p.hero),mine=p.id===slot
     const name=mine?'Bạn':p.name
     const text=h?h.name:banning()?(room.captains[t]===p.id?'Đội trưởng':'Chờ đội trưởng'):p.bot?'Chờ chọn':'Đang chọn'
     const state=showAll?(room.phase==='reveal'?'':p.loaded?'✓':room.phase==='loading'?'…':''):p.locked?svg('lock',18):mine?'◆':''
     return '<article data-seat29="'+p.id+'" class="p29-person '+(mine?'p29-self':'')+(p.locked?' p29-ready':'')+'"><div class="p29-avatar"'+trim50(p.fame50)+'>'+(h?pic(h):'<span class="p29-question">?</span>')+'</div><div class="p29-who"><strong><span>'+esc(name)+'</span>'+(room.captains[t]===p.id?svg('crown',16):'')+'</strong>'+tag50(p.fame50)+'<span>'+esc(!p.connected&&!p.bot?'Mất kết nối':text)+'</span></div><small class="p29-state">'+state+'</small></article>'
   }).join('')
 }
 function actions(){
   const ban=banning(),b=banned(side())
   const label=offline?'Đang kết nối…':ban?(b?'Đã cấm':captain()?'Cấm tướng':'Chờ đội trưởng'):me().locked?'Đã khóa tướng':'Khóa tướng'
   lock.innerHTML=svg(allowed()?'lock':'check',22)+'<span>'+label+'</span>'
   lock.disabled=!allowed()||!current||taken(current.id)||!entries.includes(current)
   dice.disabled=q('.p29-roll').disabled=!allowed()
   for(const btn of cards){
     const id=btn.dataset.p29Hero,used=taken(id),active=id===current?.id
     btn.disabled=used||!!me().locked||!!(ban&&b)
     btn.classList.toggle('p29-active',active)
     btn.classList.toggle('p29-taken',used)
     btn.setAttribute('aria-pressed',String(active))
     btn.querySelector('.p29-lock').hidden=!used
     btn.querySelector('.p29-selected').hidden=!active||used
   }
   const blocked=banned(team)
   const info=ban?(b?'Đã cấm '+b.name+' · Chờ đối thủ':captain()?'Cấm 1 tướng phe '+teams[side()]:'Đội trưởng đang cấm tướng'):(me().locked?'Đã khóa · Đối thủ đã khóa '+teammates(1-team).filter(s=>s.locked).length+'/'+size:blocked?'Không thể chọn '+blocked.name+' (bị cấm)':'')
   const legend=q('.p29-legend')
   legend.innerHTML=info?esc(info):normalLegend
   if(!history.length)log.textContent=info||(me().hero?'Đang chọn '+heroes.get(me().hero).name+'. Bấm Khóa tướng để xác nhận.':'Chạm ảnh để chọn. Hết giờ chưa chọn sẽ được bốc thăm.')
 }
 const normalLegend=q('.p29-legend').innerHTML
 function inspect(h){
   if(!h||current===h)return
   current=h
   spell.hidden=true
   $('p29-name').textContent=h.name
   $('p29-name').title=h.name
   $('p29-description').innerHTML=svg('shield',16)+esc(role[h.role])+'<i></i>'+(h.range>250?'Đánh xa':'Cận chiến')
   $('p29-stats').innerHTML=[['hp','Máu',h.hp],['mp','Mana',h.mp],['sword','Sát thương',h.damage],['shield','Giáp',h.armor]].map(([icon,title,n])=>'<span title="'+title+'">'+svg(icon,19)+n.toLocaleString('vi-VN',{maximumFractionDigits:2})+'</span>').join('')
   $('p29-skills').innerHTML=h.skills.map((s,i)=>'<button type="button" data-p29-skill="'+i+'" title="'+esc(s.name)+'"><span class="p29-skill-icon">'+pic(s)+'<b>'+keys[i]+'</b></span><small>'+esc(s.name)+'</small></button>').join('')
   model.select(h)
 }
 function cast(i){
   const base=current?.skills[i]
   if(!base)return
   if(!spell.hidden&&spell.dataset.index===String(i)){spell.hidden=true;return}
   const skill=classicSkill({rules:room.rules},base,1)
   spell.dataset.index=i
   spell.innerHTML='<b>'+esc(skill.name)+' · '+(skill.cost||0)+' MP · '+(skill.cd||0)+'s  ×</b><span>'+esc(skill.desc)+'</span>'
   spell.hidden=false
   model.cast(skill)
 }
 function filterList(){
   const words=norm(input.value.trim()).split(/\s+/)
   entries=[]
   for(const btn of cards){
     const h=heroes.get(btn.dataset.p29Hero)
     btn.hidden=!!filter.value&&filter.value!==h.role||!words.every(w=>btn.dataset.words.includes(w))
     if(!btn.hidden)entries.push(h)
   }
   q('.p29-poolbar em').textContent=entries.length
   q('.p29-empty').hidden=!!entries.length
   q('.p29-roll').hidden=!!filter.value||!!input.value
   const own=entries.find(h=>h.id===me().hero)
   if(!me().locked&&(!entries.includes(current)||own))inspect(own||entries.find(h=>!taken(h.id))||entries[0])
   grid.scrollTop=0
   actions()
 }
 function buildPool(){
   model?.dispose()
   current=null
   $('p29-live').innerHTML=stageMarkup()
   model=preview(root,side(),{silentSelection:true})
   const list=HEROES.filter(h=>h.team===side())
   q('.p29-poolbar span').textContent=banning()?'Phe '+teams[side()]:'Danh sách tướng'
   input.value=''
   filter.innerHTML='<option value="">Mọi vai trò</option>'+Object.entries(role).filter(([id])=>list.some(h=>h.role===id)).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')
   grid.innerHTML=list.map(h=>{
     const name=esc(h.name+' · '+role[h.role])
     const words=esc(norm([h.name,role[h.role],...h.skills.map(x=>x.name)].join(' ')))
     return '<button class="p29-card" data-p29-hero="'+esc(h.id)+'" data-words="'+words+'" title="'+name+'" aria-label="'+name+'">'+pic(h)+'<span class="p29-lock">'+(room.bans.includes(h.id)?'⊘':svg('lock',22))+'</span><span class="p29-selected">'+svg('check',15)+'</span></button>'
   }).join('')+'<button class="p29-card p29-roll" aria-label="Chọn ngẫu nhiên">'+svg('dice',32)+'</button><p class="p29-empty">Không có tướng phù hợp.</p>'
   cards=[...grid.querySelectorAll('[data-p29-hero]')]
   inspect(heroes.get(me().hero)||list.find(h=>!taken(h.id)))
   filterList()
 }
 function select(h){
   if(!h||taken(h.id)||me().locked||offline||(banning()&&banned(side())))return
   inspect(h)
   if(!banning())send({type:'pick',hero:h.id,lock:false})
   voiceLine(h.id,'select',true)
   actions()
 }
 function roll(){
   if(!allowed())return
   const pool=HEROES.filter(h=>h.team===side()&&!taken(h.id)&&current!==h&&!room.slots.some(s=>s.hero===h.id))
   if(!pool.length)return
   input.value=filter.value=''
   filterList()
   select(pool[Math.floor(Math.random()*pool.length)])
   q('.p29-card.p29-active')?.scrollIntoView({block:'nearest'})
 }
 input.oninput=filterList
 filter.onchange=filterList
 grid.onclick=e=>{
   if(e.target.closest('.p29-roll'))return roll()
   select(heroes.get(e.target.closest('[data-p29-hero]')?.dataset.p29Hero))
 }
 dice.onclick=roll
 lock.onclick=()=>{
   if(!lock.disabled&&allowed())send(banning()?{type:'ban',hero:current.id}:{type:'pick',hero:current.id,lock:true})
 }
 $('p29-skills').onclick=e=>cast(Number(e.target.closest('button')?.dataset.p29Skill))
 spell.onclick=()=>{spell.hidden=true}
 $('p29-leave').onclick=()=>{note.hidden=false;$('p29-stay').focus()}
 $('p29-stay').onclick=()=>{note.hidden=true;$('p29-leave').focus()}
 $('p29-quit').onclick=()=>onExit()
 function key(e){
   if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
   if(e.key==='Escape'){
     if(!note.hidden)note.hidden=true
     else if(!spell.hidden)spell.hidden=true
     else if(e.target.matches('input,select'))e.target.blur()
     else $('p29-leave').click()
   }else if(!e.target.matches('input,select')&&versus.hidden&&note.hidden&&e.key.length===1)cast(keys.indexOf(e.key.toUpperCase()))
 }
 function lineup(){
   const ready=room.slots.filter(p=>p.loaded).length
   const hint=room.phase==='loading'?'Đã tải xong '+ready+'/'+room.slots.length+' vị trí':room.phase==='reveal'?'Bạn nhận được '+heroes.get(me().hero).name:'Trận đấu bắt đầu sau'
   versus.innerHTML='<div class="p29-lineups">'+[0,1].map(t=>'<section class="p29-pane"><h2>'+teams[t]+'</h2>'+people(t,true)+'</section>').join('<strong>VS</strong>')+'</div><div class="p29-hint">'+esc(hint)+' <b id="p29-seconds"></b></div>'
 }
 function time(){
   const left=Math.max(0,(deadline-performance.now())/1000),s=Math.ceil(left)
   const value=String(s).padStart(2,'0')
   if($('p29-time').textContent!==value)$('p29-time').textContent=value
   q('.p29-ring').style.strokeDasharray=Math.min(1,left/duration[room.phase])*270+' 300'
   q('.p29-count').classList.toggle('p29-urgent',s<=10)
   if(room.phase==='countdown')$('p29-seconds').textContent=s||'Sẵn sàng'
 }
 function update(next){
   const changed=next.phase!==root.dataset.phase
   room=next
   offline=false
   root.dataset.phase=room.phase
   deadline=performance.now()+Math.max(0,room.deadline-room.serverNow)
   q('.p29-title b').textContent=titles[room.phase]
   q('.p29-count>span').textContent=({ban:'Thời gian cấm',pick:'Thời gian chọn',loading:'Chờ tải trận',reveal:'Xem đội hình',countdown:'Bắt đầu sau'})[room.phase]
   const choosing=banning()||room.phase==='pick'
   versus.hidden=choosing
   q('.p29-main').hidden=q('.p29-foot').hidden=!choosing
   if(choosing){
     if(changed)buildPool()
     if(banning()&&banned(side()))inspect(banned(side()))
     $('p29-roster').innerHTML=people(team)
     $('p29-teamcount').innerHTML=svg('lock',15)+' '+teammates(team).filter(p=>p.locked).length+'/'+size
     if(me().locked)inspect(heroes.get(me().hero))
     else if(!banning()&&current&&taken(current.id)){
       toast('Đồng đội đã khóa '+current.name+'. Hãy chọn tướng khác.')
       inspect(entries.find(h=>!taken(h.id)))
     }
     actions()
   }else{
     model?.dispose()
     model=null
     $('p29-live').replaceChildren()
     lineup()
   }
   time()
 }
 update(room)
 const interval=setInterval(time,100)
 document.addEventListener('keydown',key)
 return {update,receive,
   offline(){offline=true;q('.p29-count>span').textContent='Đang kết nối lại…';if(model)actions()},
   dispose(){clearInterval(interval);document.removeEventListener('keydown',key);model?.dispose();root.remove()}
 }
}