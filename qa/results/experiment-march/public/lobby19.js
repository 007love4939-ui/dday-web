import {HEROES} from './data.js'
import {BOUNDS} from './world.js'
import {$,esc,teams,pic,icon,iconBtn,options,teamTabs} from './ui.js'
export {lobby19,initChat,receiveLobby}
const labels={classic:'Cổ điển',fast:'Đấu nhanh',random:'Ngẫu nhiên',mid:'Một đường',custom:'Tùy chỉnh',botbattle:'Bot đấu Bot'}
const pickNames={free:'Chọn tự do',random:'Bốc thăm khi bắt đầu',draft:'Cấm chọn'}
const ranks=['Dễ','Thường','Khó','Chuyên gia','Huyền thoại']
const heroes=new Map(HEROES.map(h=>[h.id,h]))
const bubble=`<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M3 4H21V17H11L6 21V17H3Z"/><path d="M7 9H17M7 12H14"/></svg>`

const hue=n=>n===0?'faction0':n===1?'faction1':'gold'
let log=[],code,latency=null,probe=null
const status=()=>latency==null?'… ms':`${latency} ms`
function historyHTML() {
 return log.map(m=>`<p><b class="${hue(m.team)}">${m.channel==='team'?'[Đội] ':''}${esc(m.name)}</b> ${esc(m.text)}</p>`).join('')||'<p class="quiet">Gửi tin trong phòng hoặc riêng cho đồng đội.</p>'
}
function scrollLog() {
 const box=$('history19')
 if(box)box.scrollTop=box.scrollHeight
}
function receiveLobby(m){
 if(m.type==='pong'){
  const duration=Date.now()-m.at
  if(duration<0||duration>120000)return
  latency=duration
  const meter=$('latency19')
  if(meter){
   meter.textContent=status()
   meter.className=duration>170?'lag':''
  }
 }
 if(m.type==='chat'){
  log.push(m);if(log.length>40)log.shift()
  const box=$('history19')
  if(box){
   const nearEnd=box.scrollHeight-box.scrollTop-box.clientHeight<35
   box.innerHTML=historyHTML()
   if(nearEnd)scrollLog()
  }
 }
}
function startProbe(send) {
 clearInterval(probe)
 const node=$('latency19')
 const check=()=>{
  if(!node?.isConnected || node.closest('[hidden]')){clearInterval(probe);return}
  send({type:'ping',at:Date.now()})
 }
 check()
 probe=setInterval(check,5000)
}
function chatWidget(observer=false) {
 return `<div id="history19" role="log" aria-live="polite" aria-label="Trò chuyện">${historyHTML()}</div>
 <form id="talk19" autocomplete="off">
 ${observer?'':`<select aria-label="Kênh chat" id="channel19"><option value="all">Chung</option><option value="team">Đội</option></select>`}
 <input id="message19" placeholder="Viết tin nhắn…" aria-label="Tin nhắn" maxlength="180" enterkeyhint="send">
 <button title="Gửi tin" aria-label="Gửi tin">${icon('next')}</button></form>`
}
function attachChat(send) {
 const input=$('message19')
 $('talk19').onsubmit=e=>{
  e.preventDefault()
  const text=input.value.trim()
  if(!text)return
  send({type:'chat',text,channel:$('channel19')?.value||'all'})
  input.value=''
  input.focus()
 }
 scrollLog()
}
function lobby19({room:r,slot,send,modal,close}){
 const panel=$('panel'), host=slot===r.host
 const me=r.slots.find(p=>p.id===slot),observer=r.rules==='botbattle'
 const oldMessage=$('message19'), same=code===r.code&&!!oldMessage
 const typed=same?oldMessage.value:'', channel=same?$('channel19')?.value:null
 const focus=same&&document.activeElement===oldMessage
 if(!same){code=r.code;log=[];latency=null}
 const draft=r.pickMode==='draft',roll=r.pickMode==='random'
 const count=t=>r.size-r.lockedSeats.filter(n=>Math.floor(n/5)===t).length
 const balanced=count(0)===count(1)&&[1,2,3,5].includes(count(0))
 const missing=r.slots.filter(p=>!p.bot&&p.id!==r.host&&!p.ready)
 function row(id){
  const p=r.slots.find(s=>s.id===id), locked=r.lockedSeats.includes(id)
  const lvl=host&&!locked&&(!p||p.bot)?`<select data-slot="${id}" aria-label="Bot ô ${id+1}">${options([[-1,p?'Xóa Bot':'+ Bot'],...ranks.map((t,k)=>[k,t])],p?.level??-1)}</select>`:''
  const lock=host&&!p?`<button class="square" data-lock19="${id}" title="${locked?'Mở ô':'Khóa ô'}" aria-label="${locked?'Mở':'Khóa'} ô ${id+1}">${locked?icon('plus'):icon('lock')}</button>`:''
  const sit=!p&&!locked&&!observer?`<button data-move19="${id}">Vào ô</button>`:''
  const swap=p&&p.id!==slot&&p.connected&&!observer&&(!p.bot||host)&&!r.swap?`<button class="swap19" data-swap19="${id}" title="Đổi chỗ với ${esc(p.name)}" aria-label="Đổi chỗ với ${esc(p.name)}">⇄</button>`:''
  const d=heroes.get(p?.hero)
  const portrait=roll?`<i class="dice19">${icon('dice')}</i>`:pic(d)
  const chooseBot=p?.bot&&host&&!roll
  const info=p?`<b>${esc(p.name)}${id===slot?' · Bạn':''}</b><small title="${esc(d?.name)}">${roll?'Bốc thăm':esc(d?.name)}</small>`:''
  const title=chooseBot?`<button class="pick19" data-bot19="${id}" title="Chọn tướng cho ${esc(p.name)}">${portrait}<span>${info}</span></button>`:
   p?`${portrait}<span>${info}</span>`:`<span class="open19">${locked?icon('lock')+' Đã khóa':'Trống'}</span>`
  const state=!p?'':p.bot?(host?'':`<small>${ranks[p.level]}</small>`):!p.connected?'…':p.id===r.host?icon('medal'):p.ready?icon('check'):'○'
  return `<div class="seat ${id===slot?'mine':''} ${locked?'locked19':''}"><small class="num19">${id%5+1}</small>${title}${state}${swap}${sit}${lvl}${lock}</div>`
 }
 const ban=t=>{
  const d=heroes.get(r.bans.find(h=>heroes.get(h)?.team===t))
  return d?`<span class="barred19">${pic(d)} Đã cấm ${esc(d.name)}</span>`:`<button data-ban19="${t}" ${r.captains[1-t]===slot?'':'disabled'}>${r.captains[1-t]===slot?'Cấm tướng':'Đợi đối thủ cấm'}</button>`
 }
 const from=r.slots.find(p=>p.id===r.swap?.from)
 const swap=r.swap?.to===slot?`<span class="trade19">${esc(from?.name)} muốn đổi chỗ <button data-accept19="1">Đồng ý</button><button data-accept19="0">Từ chối</button></span>`:r.swap?.from===slot?`<button data-accept19="0">Hủy đề nghị đổi chỗ</button>`:''
 const hint=!balanced?'Hai bên cần mở cùng số ô (1, 2, 3 hoặc 5).':draft&&r.bans.length!==2?'Đội trưởng mỗi phe cấm một tướng đối thủ.':observer?`${r.observers.length}/16 khán giả · Bot tự chiến đấu`:host&&missing.length?`Chờ ${missing.length} người sẵn sàng`:r.autoFill?'Bot tự điền vào ô còn trống.':'Hãy điền đủ hai đội.'
 const action=host?`<button class="cta" id="start" ${!balanced||draft&&r.bans.length<2?'disabled':''}>${icon('play')} Bắt đầu</button>`:observer?'<span class="spectator19">Đang chờ chủ phòng</span>':`<button class="cta" id="ready">${icon('check')}${me?.ready?'Hủy sẵn sàng':'Sẵn sàng'}</button>`
 const custom=r.settings||{}
 panel.innerHTML=`<div class="room19">
  <div class="modalHead">${iconBtn('leave','back','Rời phòng')}
  <h2>${r.mode==='lan'?'LAN':'Online'} · ${esc(r.code)} ${r.locked?icon('lock'):''}</h2>
  <span id="latency19">${status()}</span>
  <button id="network19">Bạn bè</button><button id="invite19">Mời · QR</button></div>
  <div class="match19"><b>${count(0)}v${count(1)}</b> ${labels[r.rules]} ${r.fog&&r.rules!=='botbattle'?' · Sương mù':''} <span>·</span> ${pickNames[r.pickMode]} ${r.rules==='custom'?`<small>${custom.gold} vàng · Cấp ${custom.level} · Hồi chiêu ×${custom.cooldown} · ${custom.waveInterval}s/đợt · Tốc độ ×${custom.speed}</small>`:''}</div>
  <div class="line19">
   <div class="roster19">${observer?`<div class="pair observer19"><b>${icon('sun')} Ánh Sáng</b><b>${icon('moon')} Bóng Tối</b></div>`:teamTabs(me?.team)}
    <div class="pair seats">${[0,1].map(t=>`<section>${Array.from({length:r.size},(_,i)=>row(t*5+i)).join('')}${draft?ban(t):''}</section>`).join('')}</div>
    ${observer?`<div class="watchers19">${esc(r.observers.map(x=>x.name).join(' · '))}</div>`:''}
   </div>
   <div class="chat19">${chatWidget(observer)}</div>
  </div>
  <div class="foot19"><div>${swap||`<span class="${balanced?'':'faction1'}">${hint}</span>`}
   ${r.mode==='lan'&&host?'<small>Chọn Mời · QR để bạn bè quét mã vào phòng.</small>':''}</div>
   ${!observer&&!roll?`<button id="roster">${icon('roster')}Đổi tướng</button>`:''}${action}</div>
 </div>`
 const picker=(t,id)=>{
  const bot=r.slots.find(x=>x.id===id)
  const disabled=h=>r.bans.includes(h.id)||bot&&r.slots.some(p=>p.hero===h.id&&p.id!==id)
  const pool=HEROES.filter(h=>h.team===t)
  modal('select19',bot?`Chọn tướng cho ${esc(bot.name)}`:`Cấm tướng phe ${teams[t]}`,`<input type="search" id="find19" placeholder="Tìm tên tướng…" aria-label="Tìm tên tướng">
   <div id="pickList19">${pool.map(h=>`<button class="${bot?.hero===h.id?'on':''}" data-select19="${esc(h.id)}" ${disabled(h)?'disabled':''}>${pic(h)}<small>${esc(h.name)}</small></button>`).join('')}</div>`)
  const normalize=a=>a.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')
  $('find19').oninput=()=>{
   const q=normalize($('find19').value)
   for(const btn of $('pickList19').children)btn.hidden=!normalize(btn.textContent).includes(q)
  }
  $('pickList19').onclick=e=>{
   const hero=e.target.closest('button')?.dataset.select19
   if(!hero)return
   send(bot?{type:'bot',slot:id,level:bot.level,hero}:{type:'ban',hero})
   close()
  }
 }
 panel.querySelector('.room19').onclick=e=>{
  const d=e.target.closest('button')?.dataset
  if(!d)return
  if('move19' in d)send({type:'change',slot:+d.move19})
  if('lock19' in d)send({type:'lock',slot:+d.lock19,locked:!r.lockedSeats.includes(+d.lock19)})
  if('swap19' in d)send({type:'swap',slot:+d.swap19})
  if('accept19' in d)send({type:'swapReply',accept:d.accept19==='1'})
  if('bot19' in d)picker(Math.floor(+d.bot19/5),+d.bot19)
  if('ban19' in d)picker(+d.ban19)
 }
 attachChat(send)
 $('message19').value=typed
 if(channel&&$('channel19'))$('channel19').value=channel
 if(focus)$('message19').focus({preventScroll:true})
 startProbe(send)
}
function initChat({getRoom,send,toast,view}){
 const room=getRoom(), observer=room?.rules==='botbattle'
 const hud=$('hud'), map=$('minimap')
 if(code!==room?.code){code=room?.code;log=[]}
 const toolbar=document.createElement('div')
 toolbar.id='battle19'
 $('panel').querySelector('.room19')?.remove()
 toolbar.innerHTML=`<div class="cmd19"><button id="chatButton19" aria-label="Trò chuyện" title="Chat · Enter">${bubble}<span id="latency19">${status()}</span></button>
  ${observer?'':'<button id="mark19" title="Đánh dấu trên bản đồ nhỏ" aria-label="Đánh dấu cho đội">'+icon('target')+'</button>'}
  </div><div class="chat19" hidden>${chatWidget(observer)}</div><div id="recent19"></div>`
 hud.append(toolbar)
 const box=toolbar.querySelector('.chat19'), button=$('chatButton19'),mark=$('mark19'),recent=$('recent19')
 const channel=$('channel19')
 if(channel)channel.value='team'
 const ac=new AbortController()
 let marking=false
 const markers=new Set(), pending=[]
 function pinMode(v) {
  marking=v
  mark?.classList.toggle('on',v)
  map.classList.toggle('pingMap19',v)
  if(v)toast('Chạm bản đồ nhỏ để báo vị trí cho đội.')
 }
 function open(visible) {
  box.hidden=!visible
  button.classList.toggle('on',visible)
  recent.hidden=visible
  if(visible){pinMode(false);scrollLog();$('message19').focus({preventScroll:true})}
  else $('message19').blur()
 }
 button.onclick=()=>open(box.hidden)
 if(mark)mark.onclick=()=>{open(false);pinMode(!marking)}
 document.addEventListener('keydown',e=>{
  if(e.repeat||!$('veil').hidden||e.isComposing)return
  if(e.code==='Escape'&&(!box.hidden||marking)){
   e.preventDefault();e.stopImmediatePropagation();open(false);pinMode(false)
  }else if(e.key==='Enter'&&box.hidden&&!e.target.matches('input,select,button,textarea')){
   e.preventDefault();open(true)
  }
 },{capture:true,signal:ac.signal})
 map.addEventListener('pointerdown',e=>{
  if(!marking&&!e.altKey||observer)return
  e.preventDefault();e.stopImmediatePropagation()
  const rect=map.getBoundingClientRect(), [l,b,r,t]=BOUNDS
  const x=l+(e.clientX-rect.left)/rect.width*(r-l),y=t-(e.clientY-rect.top)/rect.height*(t-b)
  pinMode(false)
  send({type:'pingMap',x,y})
 },{capture:true,signal:ac.signal})
 function linger(el,time) {
  const job=setTimeout(()=>{el.remove();markers.delete(el)},time)
  pending.push(job)
  if(pending.length>64)pending.shift()
 }
 function ping(m){
  const dot=document.createElement('i'), [l,b,r,t]=BOUNDS
  dot.className='flare19'
  const pos=()=>{
   const rect=map.getBoundingClientRect()
   dot.style.left=(rect.left+rect.width*(m.x-l)/(r-l))+'px'
   dot.style.top=(rect.top+rect.height*(t-m.y)/(t-b))+'px'
  }
  dot.pos=pos;pos()
  hud.append(dot)
  markers.add(dot)
  linger(dot,4300)
  const flag=document.createElement('button')
  flag.className='call19'
  flag.textContent=`${m.name} · Tới đây`
  flag.onclick=()=>{view.focus(m.x,m.y);flag.remove()}
  toolbar.prepend(flag)
  for(const older of toolbar.querySelectorAll('.call19:not(:first-child)'))older.remove()
  linger(flag,4300)
 }
 function receive(m) {
  receiveLobby(m)
  if(m.type==='chat'&&box.hidden){
   const p=document.createElement('p')
   p.className=hue(m.team)
   p.textContent=(m.channel==='team'?'[Đội] ':'')+m.name+' · '+m.text
   recent.append(p)
   if(recent.children.length>3)recent.firstElementChild.remove()
   linger(p,4400)
  }
  if(m.type==='pingMap')ping(m)
 }
 attachChat(send)
 startProbe(send)
 return {receive,update(){for(const p of markers)p.pos()},dispose(){
  ac.abort();clearInterval(probe);pinMode(false)
  pending.forEach(clearTimeout)
  markers.forEach(m=>m.remove())
  toolbar.remove()
  log=[];code=null;latency=null
 }}
}

