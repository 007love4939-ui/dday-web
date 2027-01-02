import {honorEffects50} from './flair50.js'
import {rankClient50} from './rankClient50.js'
import {hour45,night45} from './day45.js'
import {teamVoice} from './voice32.js'
import {initPick29} from './pick29.js'
import {careerName,openCareer,recordResult} from './career24.js'
import {recorder,readReplay,hasReplay,archive,library,replayBar} from './replay24.js'
let recording=null,replay=null,updateReplay=null,openingReplay=false
function storeRecording(){
 if(!recording)return
 const data=recording.capture()
 archive(data).catch(()=>toast('Không đủ bộ nhớ để lưu bản xem lại.',4500))
 return data.id
}
async function playReplay(id){
 if(openingReplay||state||room)return
 openingReplay=true
 try{
   const movie=await readReplay(id)
   if(state||room)return
   close()
   disconnect()
   mode='solo'
   replay=movie
   slot=movie.data.slot
   begin(movie.state,false)
 }catch(e){toast('Không mở được bản ghi. '+e.message)}
 finally{openingReplay=false}
}
function seekReplay(tick){
 if(!replay)return
 state=replay.seek(tick)
 view?.resetTimeline(state.eventId)
 elapsed=0
 seen=state.eventId
 $('feed').replaceChildren()
 last=performance.now()
 updateHud()
 updateReplay?.()
}
import {watchTransport,retryDelay} from './transport23.js'
let retries=0
import {markRitual50} from './ritualView50.js'
import {markFountains} from './fountainUI28.js'
import {concealed36} from './guardPosts36.js'
import {teamView,drawFog} from './vision22.js'
import { classicSkill } from './classicSkill19.js'
import { summonNotice46 } from './abilities.js'
import { initSkillHud, upgradeButton } from './skillHud.js'
import { openLearning } from './learning.js'
import { learning } from './learningRules.js'
import { MAX_HERO_LEVEL } from './heroStats19.js'
import { renderHome } from './menu19.js'
import { initNetwork } from './net19.js'
import { lanBrowser } from './lan19.js'
import { lobby19,initChat,receiveLobby } from './lobby19.js'
import { openStore,updateStore } from './store19.js'
import { openMarket30, refreshMarket30 } from './market30.js'
import { ruleItem, inventoryItem30 as item } from './equipment.js'
import { openPicker,openResults,disposeShowcase } from './showcase.js'
import { initMobile } from './mobile19.js'
import { updatePlayerEffects } from './playerHud.js'
import { getEventStatus } from './events19.js'
import { HEROES,ITEMS } from './data.js'
import { BOUNDS } from './world.js'
import { createGame,step,command,DEFAULT_BOT_LEVEL,migrateGame } from './sim.js'
import { createRenderer } from './renderer.js'
import { sound,setMuted,voiceLine,setEffectsVolume,musicBus } from './sfx.js'
import { soundtrack,percent } from './music24.js'
import { $,esc,role,levels,teams,clock,keys,icon,pic,iconBtn,choices,options,cost,teamTabs,attrs,describe,heroCard,toolbar,manual,selfCast,toggleActive } from './ui.js'

import {installer} from './install33.js'
import {createScoreboard} from './scoreboard34.js'
import {autoButtons,bindHold,showAutoSettings,autoStatus} from './autoHud35.js'
import {initSquadHud44} from './squadHud44.js'
const board=createScoreboard()
const lookup=(list,id)=>list.find(d=>d.id===id)
const hero=id=>lookup(HEROES,id)
const pool=t=>HEROES.filter(d=>d.team===t)
const random=a=>a[Math.floor(Math.random()*a.length)]
import {storageKey} from './storage24.js'
const saved=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(storageKey(key)))??fallback}catch{return fallback}}
function save(key,value){try{if(value==null)localStorage.removeItem(storageKey(key));else localStorage.setItem(storageKey(key),JSON.stringify(value));return true}catch{return false}}
const opts={fog:true,pickMode:'free',custom:{gold:600,level:1,cooldown:1,waveInterval:20},size:3,rules:'classic',team:0,level:DEFAULT_BOT_LEVEL,name:'Người chơi',autoFill:true,muted:false,quality:'auto',picks:[],...saved('settings',{})}
if(opts.custom&&Object.hasOwn(opts.custom,'speed'))delete opts.custom.speed
// Older profiles saved Normal even if the player only edited their name.
if((opts.level===1&&!opts.botLevelChosen)||!Number.isInteger(opts.level)||!levels[opts.level])opts.level=DEFAULT_BOT_LEVEL
if(careerName())opts.name=careerName()
opts.musicVolume=percent(opts.musicVolume,35)
opts.effectsVolume=percent(opts.effectsVolume,100)
const music=soundtrack(new Audio(),document,musicBus)
applyMix()

let mode='solo',room=null,slot=0,state=null,view=null,dialog='',pending=null,seen=0,notice,online=false
let socket=null,session=null,code='',pass='',rooms=[],addresses=[],connected=false,connecting=false,retryTimer
const serverDefault=/JudgementAndroid/.test(navigator.userAgent)||location.hostname==='judgement.invalid'||!location.host?'':location.origin
let endpoint=serverDefault
let lanHomeURL=serverDefault
function onlineServer(){
 const savedURL=saved('onlineURL','')
 // Only this static deployment needs a separate WebSocket server.
 if(location.origin==='https://dday-web.007love4939.workers.dev'&&
    (!savedURL||savedURL===location.origin||savedURL===location.origin+'/')){
  return 'https://dday-web.onrender.com'
 }
 return savedURL||serverDefault
}
const effects50=honorEffects50()
function badges50(){
 const badges=Object.fromEntries((room?.slots||[]).filter(s=>s.fame50).map(s=>[s.id,s.fame50]))
 if(!spectator()&&ranks50.badge)badges[slot]??=ranks50.badge
 return badges
}
const ranks50=rankClient50({modal,close,toast,name:()=>opts.name})
const listRequest=()=>mode==='lan'?{type:'list',lan:true}:{type:'list'}
const lanMenu=lanBrowser({modal,close,toast,enter(row,password){
 if(!opts.name.trim())return toast('Nhập tên người chơi.')
 if(row.endpoint){
   disconnect()
   endpoint=row.endpoint
 }
 code=row.code
 join(false,password)
}})
const mySlot=()=>room?.slots.find(s=>s.id===slot)
const voice=teamVoice({
 emit:msg=>{if(socket?.readyState===WebSocket.OPEN)send(msg)},
 duck:talking=>music.duck(talking),toast,saved,save,
 avatar:code=>hero(code)?.icon
})
let chat=null,mobile=null,watch=null,squad=null
let vision=null
function visibleState(){
 if(!state?.fog||state.winner!=null||online||spectator())return state
 if(!vision||vision.time!==state.time||vision.eventId!==state.eventId)vision=teamView(state,myHero()?.team)
 return vision
}
const spectator=()=>!!replay||state?.rules==='botbattle'||!!state?.watchClassic40
const displaySlot=()=>spectator()?watch:slot
const myHero=()=>state?.units.find(u=>u.kind==='hero'&&u.slot===displaySlot())
const chosen=(team=opts.team)=>hero(opts.picks[team])?.team===team?hero(opts.picks[team]):pool(team)[0]
const setting=(k,v)=>{opts[k]=v; save('settings',opts)}
const visible=(id,show)=>{$(id).hidden=!show}
function toast(text,ms=2600){
 clearTimeout(notice)
 $('toast').textContent=text
 visible('toast',!!text)
 if(text)notice=setTimeout(()=>visible('toast',false),ms)
}
let learningPanel=null,skillHud=null
function disposeLearning(){
 learningPanel?.dispose()
 learningPanel=null
}
function learn(index){
 if(!state||ended||spectator()||dialog)return
 aim(null)
 directions.clear()
 learningPanel=openLearning({hero:hero(myHero().code),index,getHero:myHero,getState:()=>state,modal,close,issue,toast,online})
}
function modal(kind,title,html){
 squad?.close()
 skillHud?.reset()
 disposeLearning()
 if(dialog==='picker'&&kind!=='picker')disposeShowcase()
 if(dialog==='board')board.unmount()
 dialog=kind
 $('modal').className='panel '+kind
 $('modal').innerHTML=`<div class="modalHead"><h2>${title}</h2>${kind==='result'?'':iconBtn('close','close','Đóng')}</div><div class="scroll">${html}</div>`
 visible('veil',true)
}
function close(){
 if(dialog==='result'&&state)return
 disposeLearning()
 if(dialog==='picker')disposeShowcase()
 if(dialog==='board')board.unmount()
 dialog=''
 visible('veil',false)
 $('modal').replaceChildren()
}
function roster(){
 if(room)return
 const team=mySlot()?.team??opts.team
 const pick=mySlot()?.hero??chosen(team).id
 const taken=new Set(room?.slots.filter(s=>s.id!==slot).map(s=>s.hero))
 for(const id of room?.bans||[])taken.add(id)
 openPicker({rules:room?.rules??opts.rules,team,pick,taken,modal,chooseHero,toast})
}
function chooseHero(id){
 const d=hero(id)
 if(!d)return
 opts.picks[d.team]=id;save('settings',opts);sound('pick')
 voiceLine(id,'select')
 close()
 if(room)send({type:'change',hero:id,ready:false})
 else home()
}
const install=installer({modal,close,toast,icon,current:()=>dialog})
function prediction50(){return '<div class="pickRank50">Dự đoán '+['Ánh Sáng','Bóng Tối'].map((s,i)=>'<button data-pick50="'+i+'" aria-pressed="'+(i===(opts.pick50===1?1:0))+'">'+s+'</button>').join('')+'</div>'}
function home(){
 if(state||selection)return
 if(mode!=='solo'&&['training','survival'].includes(opts.rules))setting('rules','classic')
 if(opts.rules==='survival'&&opts.team!==0)setting('team',0)
 if(room)$('utility').innerHTML=toolbar(opts.muted)+iconBtn('options33','options33','Tùy chọn')
 $('home').className=room?'lobby':mode==='solo'?'single':'multi'
 if(room){lobby();if(room.rules==='botbattle'&&room.phase==='lobby'){
  const bar=document.querySelector('.watchers19');if(bar)bar.innerHTML=prediction50()
 }return}
 renderHome({mode,opts,endpoint,code,pass,connected,connecting,addresses,rooms,chosen,saved,setting,home})
 if(mode==='solo'&&opts.rules==='botbattle'){const row=document.querySelector('.m19-special');if(row)row.outerHTML=prediction50()}
 $('utility').insertAdjacentHTML('beforeend',iconBtn('options33','options33','Tùy chọn'))
 $('utility').insertAdjacentHTML('afterbegin',iconBtn('openFame50','cup50','Vinh danh · Xếp hạng Online và thành tích')+iconBtn('profile24','profile50','Hồ sơ trên máy')+iconBtn('replays24','reload','Xem lại trận Solo'))
 if(mode!=='solo')list()
}
function list(){
 if(!$('rooms'))return
 $('status').textContent=connected?'● Đã kết nối':connecting?'○ Đang kết nối':'○ Chưa kết nối'
 $('status').className=connected?'connected':''
 $('address').textContent=mode==='lan'&&connected?addresses.join(' · '):''
 if(mode==='lan')return lanMenu.render({connected,connecting,addresses,endpoint})
 network.renderOnline(connected)
}
let selection=null,prepared=false
function finishSelection(){
 if(!selection)return
 selection.dispose()
 selection=null
 voice.mount()
 if(state){
   $('hud').inert=false
   sound('start')
   if(prepared){
     last=performance.now()
     frame=requestAnimationFrame(run)
   }
 }
}
function showSelection(){
 if(selection)return selection.update(room)
 close()
 visible('home',false)
 $('utility').replaceChildren()
 $('panel').replaceChildren()
 selection=initPick29({room,slot,send,toast,onExit:()=>exit()})
}
function lobby(){
 lobby19({room,slot,send,addresses,toast,modal,close,leave:exit,roster,endpoint})
 voice.mount()
}
function targetURL(){
 if(!endpoint.trim())throw Error('Nhập địa chỉ máy chủ trước khi kết nối.')
 const uri=new URL(/^[a-z]+:\/\//i.test(endpoint)?endpoint:(mode==='lan'?'http://':'https://')+endpoint)
 if(!['http:','https:','ws:','wss:'].includes(uri.protocol)||uri.username||uri.password)throw Error('Địa chỉ máy chủ không hợp lệ.')
 if(mode==='lan'&&!uri.port&&!/^https?:\/\//i.test(endpoint))uri.port=(location.port||'2024')
 uri.protocol=['http:','ws:'].includes(uri.protocol)?'ws:':'wss:'
 uri.pathname='/ws';uri.search='';uri.hash=''
 return uri.href
}
function disconnect(){
 voice.reset()
 lanMenu.reset()
 clearTimeout(retryTimer)
 const old=socket
 socket=null;connected=connecting=false;rooms=[];addresses=[]
 if(old){old.close();network.receive({type:'offline'})}
}
function send(msg){
 if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(ranks50.enrich(msg,socket.url)))
 else toast('Đang chờ kết nối lại…')
}
function connect(request=listRequest()){
 if(request.type==='list')request=listRequest()
 clearTimeout(retryTimer)
 let url
 try{url=targetURL()}catch(e){toast(e.message);return}
 if(socket?.readyState===WebSocket.OPEN&&socket.url===url){send(request);return}
 disconnect()
 if(mode==='lan')lanMenu.reset(request.type==='list'?code:'')
 let ws
 try{ws=socket=new WebSocket(url)}
 catch{toast('Không thể mở máy chủ. Kiểm tra địa chỉ và giao thức.');return}
 watchTransport(ws)
 connecting=true;list()
 const timeout=setTimeout(()=>{if(socket===ws&&!connected)ws.close()},7500)
 ws.onopen=()=>{
  clearTimeout(timeout)
  if(socket!==ws)return
  connected=true;connecting=false;list()
  if(mode!=='lan'||!serverDefault)save(mode+'URL',endpoint)
  send(listRequest())
  if(request.type!=='list')send(request)
 }
 let resuming=request.type==='resume'
 ws.onmessage=({data})=>{
  if(ws!==socket)return
  const m=JSON.parse(data)
  switch(m.type){
   case 'start50':case 'finish50':ranks50.network(m);break
   case 'voice32':voice.receive(m);break
   case 'list':
    rooms=m.rooms;addresses=m.addresses||[]
    if(mode==='lan')lanMenu.receive(m,endpoint)
    network.receive(m);list();break
   case 'net19':ranks50.link(m,ws.url);network.receive(m);break
   case 'chat':case 'pingMap':case 'pong':if(selection)selection.receive(m);else if(chat)chat.receive(m);else receiveLobby(m);break
   case 'session':slot=m.slot;session={mode,token:m.token,endpoint,code:m.code||room?.code||code,graceMs:m.graceMs};save('session',session);break
   case 'room':
    resuming=false;retries=0;room=m.room;slot=m.slot??slot
    if(room.phase==='lobby'&&room.rules!=='custom')void ranks50.identify(ws)
    if(session){session.code=room.code;save('session',session)}
    if(['ban','pick','reveal','loading','countdown'].includes(room.phase))showSelection()
    else if(room.phase==='playing')finishSelection()
    else if(!state){if(dialog==='picker')close();home()}
    voice.room(room,slot)
    break
   case 'prepare':
    // The server simulates no ticks until clients finish preparing or time out.
    if(!state)begin(m.state,true)
    else if(prepared&&selection&&room.phase==='loading')send({type:'loaded'})
    break
   case 'state':
    if(m.state.winner!=null)voice.reset()
    finishSelection()
    if(!state)begin(m.state,true)
    else {previousState=state;receivedAt=performance.now();state=m.state;board.observe(state)}
    break
   case 'error':
    if(resuming){resuming=false;exit(false)}
    else if(mode==='lan'&&!room&&!session&&endpoint!==lanHomeURL)restoreLan()
    learningPanel?.error();skillHud?.error();toast(m.message);break
   case 'left':exit(false);break
  }
 }
 ws.onclose=e=>{
  clearTimeout(timeout)
  if(ws!==socket)return
  voice.reset()
  selection?.offline()
  socket=null;connected=connecting=false;rooms=[];addresses=[]
  lanMenu.reset(code)
  network.receive({type:'offline'});list()
  if(e.code===4001){session=null;exit(false);toast('Phiên đã chuyển sang cửa sổ khác.');return}
  if(session){toast('Mất kết nối. Đang thử lại…');retryTimer=setTimeout(()=>{if(session)connect({type:'resume',token:session.token})},retryDelay(retries++))}
  else if(mode==='lan'&&endpoint!==lanHomeURL){
    toast('Không kết nối được với chủ phòng. Đang tải lại danh sách LAN.')
    restoreLan()
  }else toast('Không kết nối được. Kiểm tra máy chủ và cổng.')
 }
}
function restoreLan(){
 disconnect()
 endpoint=lanHomeURL
 code=pass=''
 home()
 if(endpoint)connect()
}
function join(create,password=pass){
 if(!create&&!code.trim())return toast('Điền mã hoặc chọn phòng.')
 if(!opts.name.trim())return toast('Nhập tên người chơi.')
 const {name,size,rules,team,autoFill,level}=opts
 const user={name:name.trim(),team,password,pick50:opts.pick50===1?1:0}
 if(!create&&mode==='lan'){
   // Omit the side so the server can balance teams and select the last free seat.
   return connect({type:'join',mode,name:user.name,pick50:user.pick50,password,code:code.trim().toUpperCase()})
 }
 connect(create?{...user,type:'create',size,rules,mode,fog:opts.fog,autoFill,level,pickMode:rules==='random'?'random':rules==='botbattle'?'free':opts.pickMode,settings:rules==='custom'?opts.custom:undefined}:{...user,type:'join',mode,code:code.trim().toUpperCase()})
}
function solo(watchClassic=false){
 const {name,rules,level}=opts
 const size=rules==='training'?1:opts.size
 slot=rules==='survival'?0:opts.team*5
 const slots=[],shuffle=rules==='random'||rules==='botbattle'
 for(const t of rules==='survival'?[0]:[0,1]){
  const available=pool(t).filter(h=>shuffle||h.id!==chosen().id)
  for(let i=0;i<size;i++){
   const id=t*5+i,bot=watchClassic||id!==slot||rules==='botbattle'
   const data=id!==slot||shuffle?available.splice(Math.floor(Math.random()*available.length),1)[0]:chosen()
   slots.push({team:t,id,hero:data.id,level,bot,name:bot?(rules==='training'?'Mục tiêu':'Bot '+data.name):name.trim()||'Bạn'})
  }
 }
 const config={mode:'solo',size,rules,slots,fog:!!opts.fog,seed:Math.floor(Math.random()*2147483000)}
 const game=createGame({...config,settings:opts.custom})
 if(watchClassic)ranks50.reset();else ranks50.solo(config,slot,opts.pick50===1?1:0)
 if(watchClassic)game.watchClassic40=true
 begin(game,false)
}
let previousState=null,receivedAt=0
// Blend adjacent snapshots visually. Commands always use the server snapshot.
function renderState(t){
 if(!online||!previousState||state.winner!=null)return visibleState()
 const span=state.time-previousState.time
 const mix=Math.min(1,Math.max(0,(t-receivedAt)/100))
 if(span<=0||span>.35||mix===1)return state
 const old=new Map(previousState.units.map(u=>[u.id,u]))
 return {...state,units:state.units.map(u=>{
  const p=old.get(u.id)
  if(!p||p.hp<=0||u.hp<=0||Math.abs(p.x-u.x)+Math.abs(p.y-u.y)>260)return u
  return {...u,x:p.x+(u.x-p.x)*mix,y:p.y+(u.y-p.y)*mix}
 })}
}
const tactics40={
  waitWave:'Chờ lính giao tranh',waveStep:'Lùi giữa hai đòn',saveWave:'Rời tuyến đầu',
  waitBolt:'Đề phòng sét choáng',focusSeer:'Tập trung đánh Seer',spreadJudge:'Tản ra tránh sét',
  convoy:'Hộ tống quân công thành',protectSiege:'Bảo vệ quân công thành',
  rally:'Chờ đợt lính',screen:'Đi sau lính',farm:'Đánh lính',lastHit:'Chờ kết liễu lính',
  retreat:'Rút về hồi máu',restock:'Về mua đồ',yield:'Nhường đường',disengage:'Rời tầm trụ',
  dodge:'Né chiêu',siege:'Đánh công trình',push:'Đẩy đường',defend:'Thủ nhà',duel:'Đánh tướng',
  judge:'Đánh Judge',avoidJudge:'Tránh Judge',hold:'Giữ vị trí',lane:'Ra đường',rotate:'Đổi đường',
  split:'Đẩy lẻ',protect:'Bảo vệ đồng đội',rescue:'Tiếp ứng đồng đội',escort:'Hộ tống',
  ambush:'Phục kích',counter:'Phản công',gank:'Đánh úp',kite:'Vừa đánh vừa lùi',
  press:'Áp sát',strafe:'Di chuyển ngang',orbit:'Đánh vòng',lure:'Nhử địch',flank:'Đánh sườn',
  cover:'Che chắn',peel:'Cản truy đuổi',guard:'Phòng thủ'
}
function showTactic40(h){
 const label=$('tactic40')
 if(!label)return
 const next=h.hp<=0?'Chờ hồi sinh':h.stopUntil41>state.time?'Dừng thời gian':h.stun>0?'Bị choáng':h.portalAt>state.time?'Đang dịch chuyển':
   tactics40[h.tactic]||'Chọn vị trí'
 if(label.textContent!==next)label.textContent=next
}
function observe(id){
 const h=state.units.find(u=>u.slot===id&&u.kind==='hero')
 if(!h||!spectator())return
 watch=id
 const def=hero(h.code)
 const picture=$('portrait').querySelector('img')
 if(picture)picture.remove()
 $('portrait').insertAdjacentHTML('afterbegin',pic(def))
 document.querySelector('.character .stats strong').textContent=def.name
 for(const [i,sk] of def.skills.entries()){
  const btn=$('skill'+i)
  btn.querySelector('img')?.remove()
  btn.insertAdjacentHTML('afterbegin',pic(sk))
  btn.title=describe(classicSkill(state,sk,h.skillLevels[i]||1))
 }
 view.follow()
 updateHud()
}
let elapsed=0,tickClock=0,frame=0,last=0,ended=false,inventory='',directions=new Set()
const mini=new Image()
mini.src='assets/minimap.jpg'
function begin(s,net,journal){
 effects50.reset()
 board.reset()
 vision=null
 prepared=false
 $('hud').inert=!!selection
 recording=!net&&!replay&&!s.watchClassic40&&!['training','botbattle'].includes(s.rules)?recorder(s,slot,journal):null
 visible('loading',true)
 visible('home',false)
 visible('field',true)
 visible('hud',true)
 $('utility').replaceChildren()
 previousState=null
 watch=replay||s.watchClassic40?slot:s.units.find(u=>u.kind==='hero')?.slot
 online=net;state=s;meterStart=performance.now();sampleFrames=0;pending=null;seen=state.eventId||0;ended=false;inventory=''
 close()
 const h=myHero()
 if(!h){exit();toast('Không tìm thấy tướng của bạn.');return}
 const d=hero(h.code)
 $('hud').innerHTML=`<div class="topbar">
  <button id="shop" title="Cửa hàng (B)">${icon('store')}<span id="wallet"></span></button>
  <button id="scores" title="Bảng điểm (Tab)"><b id="ls"></b><span id="timer">00:00</span><b id="rs"></b></button>
  <div class="tools">${iconBtn('orders','flag','Lệnh cho Bot')}${iconBtn('menu','menu','Menu (Esc)')}</div>
 </div>
 <div class="mapBox"><canvas id="minimap" width="450" height="245" aria-label="Bản đồ nhỏ"></canvas><small id="wave"></small></div>
 <div class="cameraControls">${iconBtn('plus','plus','Phóng to')}${iconBtn('minus','minus','Thu nhỏ')}${iconBtn('focus','target','Theo tướng (Space)')}</div>
 <div class="character" role="group" aria-label="Thông tin tướng">
  <div id="playerEffects" role="group" hidden></div>
  <div class="heroFace"><button id="portrait" aria-label="Theo tướng">${pic(d)}<b id="lv"></b></button>${upgradeButton(4)}</div>
  <div class="stats"><strong>${esc(d.name)}</strong><div class="bar" id="life"></div><div class="bar" id="mana"></div><div id="xp" role="progressbar" aria-label="Kinh nghiệm" aria-valuemin="0"></div><div id="items"></div></div>
 </div>
 <div class="actions">
  <div class="extras"><button id="learnOpen" title="Sổ kỹ năng (K)">${icon('book')}<b></b></button>${iconBtn('stop','stop','Dừng (X)')}${autoButtons}</div>
  <div class="skillbar">${d.skills.map((sk,i)=>`<div class="skill"><button id="skill${i}" data-skill="${i}" draggable="false">${pic(sk)}<kbd>${keys[i]}</kbd><span id="cd${i}"></span></button><i id="rank${i}" aria-hidden="true"></i>${upgradeButton(i)}</div>`).join('')}</div>
 </div>
 <div id="feed"></div><div id="statusBar"></div><button id="aim" hidden></button>`
 $('hud').classList.toggle('watch19',spectator())
 if(spectator()){
  const lineup=state.units.filter(u=>u.kind==='hero').map(u=>[u.slot,teams[u.team]+' · '+hero(u.code).name])
  $('hud').insertAdjacentHTML('beforeend','<select id="watch19" aria-label="Theo dõi tướng">'+options(lineup,watch)+'</select>')
  if(s.watchClassic40){
   const menu=$('watch19'),info=document.createElement('div')
   info.id='watchInfo40'
   menu.replaceWith(info)
   info.append(menu)
   info.insertAdjacentHTML('beforeend','<span id="tactic40"></span>')
   showTactic40(h)
  }
 }
 if(state.rules==='training')$('orders').outerHTML='<button id="practice19" aria-label="Tập luyện">Tập luyện</button>'
 $('hud').insertAdjacentHTML('beforeend','<div id="event19"></div><output id="fps19" hidden></output>')
 try{
  view=createRenderer($('game'),{onPick:pick,onPan:()=>{},noticeClearance(){
    const bar=replay?$('playback24'):$('event19')
    return bar?.textContent?bar.getBoundingClientRect().bottom-$('game').getBoundingClientRect().top:0
  }})
  if(s.eventId)view.resetTimeline(s.eventId)
  view.quality(opts.quality);view.follow()
  setupMap()
  if(!spectator()){
   const access={getState:visibleState,getHero:myHero,issue,toast}
   const blocked=()=>!!selection||!!dialog||ended||!state||state.winner!=null
   skillHud=initSkillHud({...access,hero:d,blocked,cancelCast:()=>{mobile?.cancelCast();aim(null)}})
   bindHold($('auto'),()=>{if(!blocked())openAutoSettings()})
   mobile=initMobile({...access,view,skill,aim,modal,close,paused:blocked})
   if(s.rules==='classic')squad=initSquadHud44({...access,view,blocked,resetCast(){mobile?.cancelCast();aim(null)}})
  }
  if(replay){
    updateReplay=replayBar(replay,seekReplay,()=>exit())
    updateReplay()
   }
   if(net)chat=initChat({getRoom:()=>room,getSlot:()=>slot,getState:()=>state,send,toast,view})
  if(net)voice.mount()
  updateHud()
  elapsed=0;tickClock=0;last=performance.now()

  if(!selection)sound('start')
  const initialView=view
  view.render(visibleState(),displaySlot(),.016)
  view.ready().then(()=>{
    if(view!==initialView||!state)return
    prepared=true
    if(selection){
      if(connected&&room?.phase==='loading')send({type:'loaded'})
      return
    }
    last=performance.now()
    frame=requestAnimationFrame(run)
  })
 }catch(e){console.error(e);exit();toast('Lỗi hiển thị. '+e.message,6500)}
}
let meterStart=0,sampleFrames=0
function run(t){
 if(!state||!view)return
 const dt=Math.max(0,Math.min((t-last)/1000,.3))
 last=t
 const paused=!online&&(!!dialog||replay?.paused||replay?.done)
 if(!online&&!paused&&!ended){
   elapsed+=dt
   while(elapsed>=(replay?.tickDuration??.05)){
     elapsed-=replay?.tickDuration??.05
     if(replay)state=replay.seek(replay.tick+1)
     else if(state.winner==null){step(state,.05);recording?.tick();ranks50.tick()}
     if(replay?.done||state.winner!=null)break
   }
   updateReplay?.()
 }
 if(directions.size&&!dialog){
  const axis=(a,b)=>Number(directions.has(a))-Number(directions.has(b))
  view.pan(axis('ArrowRight','ArrowLeft')*dt*1600,axis('ArrowUp','ArrowDown')*dt*1600)
 }
 if(!online)board.observe(visibleState())
 view.render(renderState(t),displaySlot(),paused?0:dt)
 if(opts.fps){
  sampleFrames++
  if(t-meterStart>=800){
    $('fps19').hidden=false
    $('fps19').textContent=Math.round(1000*sampleFrames/(t-meterStart))+' FPS · '+visibleState().units.length+' đơn vị'
    meterStart=t;sampleFrames=0
  }
 }
 if(!$('loading').hidden)visible('loading',false)
 tickClock+=dt
 if(tickClock>.085){tickClock=0;updateHud()}
 if(!replay&&!ended&&state.winner!=null){
  ended=true;updateHud()
  const win=state.winner===myHero()?.team
  sound(win?'victory':'defeat')
  if(online){save('session',null);session=null}
  else if(!state.watchClassic40&&saved('solo')?.state?.seed===state.seed)save('solo',null)
  const replayId=storeRecording()
   if(!spectator()&&state.rules!=='custom'&&state.rules!=='training')recordResult({state,slot,online,replayId,matchId:online?'net-'+room?.code+'-'+state.seed+'-'+slot:replayId})
   openResults({state,slot:displaySlot(),spectator:spectator(),modal})
   ranks50.result(state,online)
 }
 frame=requestAnimationFrame(run)
}
function exit(notify=true){
 effects50.reset()
 ranks50.reset()
 voice.reset()
 selection?.dispose()
 selection=null
 prepared=false
 $('hud').inert=false
 music.update(null)
 if(online||room||session){save('session',null);if(notify&&connected)send({type:'leave'})}
 if(notify)disconnect()
 recording=replay=updateReplay=null
 chat?.dispose();chat=null
 skillHud?.dispose();skillHud=null
 squad?.dispose();squad=null
 mobile?.dispose();mobile=null
 session=room=state=previousState=vision=null
 board.reset()
 retries=0;online=false;ended=false;pass=code=''
 clearTimeout(retryTimer)
 cancelAnimationFrame(frame)
 directions.clear()
 view?.dispose();view=null
 close()
 $('hud').replaceChildren()
 visible('loading',false);visible('hud',false);visible('field',false);visible('home',true)
 if(mode==='lan'&&endpoint!==lanHomeURL)return restoreLan()
 home()
 if(mode!=='solo'&&endpoint&&notify)connect()
}
function updateHud(){
 music.update(state,myHero()?.team)
 if(dialog==='audio24')refreshSong()
 const h=myHero()
 if(!h)return
 const meter=(id,n,total,text)=>{const el=$(id);el.style.setProperty('--fill',Math.min(100,Math.max(0,n/total*100))+'%');if(text!=null)el.textContent=text}
 meter('life',h.hp,h.maxHp,Math.ceil(h.hp)+' / '+h.maxHp)
 meter('mana',h.mp,h.maxMp,Math.floor(h.mp)+' / '+h.maxMp)
 meter('xp',h.xp,h.nextXp||1)
 const xp=$('xp')
 xp.setAttribute('aria-valuemax',h.nextXp||1)
 xp.setAttribute('aria-valuenow',h.xp)
 updatePlayerEffects($('playerEffects'),h,state.time)
 $('lv').textContent=h.level
 $('portrait').classList.toggle('fallen',h.hp<=0)
 if(!spectator()&&state.rules!=='custom'&&state.rules!=='training')effects50.update(h,mySlot()?.fame50||ranks50.badge,!selection&&state.time>0)
 $('ls').textContent=state.score[0]
 $('rs').textContent=state.score[1]
 $('timer').textContent=clock(state.time)
 if(state.rules==='classic'){
  const timer=$('timer'),night=night45(state)
  timer.dataset.sun=night?'night':'day'
  timer.title=(night?'Đêm':'Ngày')+' · '+clock(Math.floor(hour45(state)*60))+' trong bản đồ'
 }else delete $('timer').dataset.sun
 const wallet=$('wallet'),amounts=Math.floor(h.gold)+':'+Math.floor(h.wood??0)
 if(wallet.dataset.amounts!==amounts){
   wallet.innerHTML=cost(h.gold,h.wood,true)
   wallet.dataset.amounts=amounts
 }
 $('wave').textContent=state.rules==='training'?'Luyện tập':'Đợt '+state.wave+' · '+Math.max(0,Math.ceil(state.nextWave-state.time))+'s'
 if(state.watchClassic40)showTactic40(h)
 const autoText=autoStatus(state,h)
 $('focus').classList.toggle('on',view.camera().follow)
 $('statusBar').textContent=online&&!connected?'Mất kết nối…':h.hp<=0?`Hồi sinh sau ${Math.ceil(h.respawn)}s`:h.stopUntil41>state.time?'Dừng thời gian · '+Math.ceil(h.stopUntil41-state.time)+'s':h.stun>0?'Choáng':h.root>0?'Trói chân · '+Math.ceil(h.root)+'s':h.portalAt>state.time?'Đang dịch chuyển…':autoText
 if(h.hp<=0&&pending!=null)aim(null)
 skillHud?.update()
 learningPanel?.update()
 h.cd.forEach((cd,i)=>{
  const lvl=h.skillLevels[i],info=learning(h,i)
  $('skill'+i).classList.toggle('canLearn',!lvl&&info.can)
  const d=classicSkill(state,hero(h.code).skills[i],lvl||1)
  const capacity=summonNotice46(state,h,d,lvl)
  const badge=$('cd'+i)
  badge.textContent=!lvl?(h.level<info.need?'Cấp '+info.need:''):cd>0?Math.ceil(cd):capacity?.badge||''
  badge.classList.toggle('summon46',!!capacity&&cd<=0)
  if(capacity)$('skill'+i).setAttribute('aria-description',capacity.message)
  else $('skill'+i).removeAttribute('aria-description')
  $('skill'+i).classList.toggle('dim',cd>0||!lvl||!!capacity?.blocked||h.mp<castCost(h,d))
  $('skill'+i).classList.toggle('on',i===pending||toggleActive(state,h,d))
  if(spectator())$('rank'+i).textContent='◆'.repeat(lvl)
 })
 if(inventory!==JSON.stringify(h.items)){
  inventory=JSON.stringify(h.items)
  $('items').innerHTML=listItems(h,false)
 }
 const status=state.rules==='training'?(state.freeCast?'Không hồi chiêu':''):getEventStatus(state)
 $('event19').textContent=typeof status==='string'?status:(status?.label||'')
 const stats='STR '+Math.floor(h.str)+' · AGI '+Math.floor(h.agi)+' · INT '+Math.floor(h.int)
 const progress=h.level>=MAX_HERO_LEVEL?'Đã đạt cấp tối đa '+MAX_HERO_LEVEL:'Kinh nghiệm '+h.xp+' / '+h.nextXp
  xp.setAttribute('aria-valuetext',progress)
  $('portrait').title=stats+' · '+progress
 updateStore(h)
 if(dialog==='market30')refreshMarket30()
 mobile?.update()
 squad?.update()
 chat?.update()
 if(dialog==='board')board.refresh(visibleState())
 for(const e of visibleState().events)if(e.id>seen){
  seen=e.id
  if((e.kind==='msg'||e.kind==='kill')&&e.text){
   const line=document.createElement('div')
   line.textContent=e.text;line.className='faction'+e.team
   const feed=$('feed')
   feed.append(line)
   if(feed.children.length>3)feed.firstElementChild.remove()
   setTimeout(()=>line.remove(),4300)
  }
 }
 drawMap()
}
function drawMap(){
 const c=$('minimap'),ctx=c.getContext('2d'),[l,b,r,t]=BOUNDS
 const sx=c.width/(r-l),sy=c.height/(t-b)
 ctx.fillStyle='#16251a';ctx.fillRect(0,0,c.width,c.height)
 if(mini.naturalWidth)ctx.drawImage(mini,0,0,c.width,c.height)
 const x=v=>(v-l)*sx,y=v=>(t-v)*sy
 ctx.save()
 ctx.fillStyle='#0004';ctx.fillRect(0,0,c.width,c.height)
 const team=myHero()?.team
 const snap=visibleState()
 drawFog(ctx,snap,(a,b)=>({x:x(a),y:y(b)}),c.width,c.height,sx,true)
 markFountains(ctx,snap,x,y)
 markRitual50(ctx,snap,x,y)
 const units=snap.units.filter(u=>u.hp>0&&
  (state.rules!=='classic'||u.team===team||!concealed36(snap,team,u)))
 for(const u of units.sort((a,b)=>(a.kind==='hero')-(b.kind==='hero'))){
  const me=u.kind==='hero'&&u.slot===displaySlot(),size=me?10:u.giant50?10:u.kind==='hero'?8:u.kind==='base'?10:u.commander?6:u.kind==='tower'?5:2.5
  ctx.beginPath()
  ctx.fillStyle=me?'#fff6a1':u.team===2?'#e9bcff':u.team?'#ff4d3f':'#51caff'
  ctx.strokeStyle='#111';ctx.lineWidth=2
  if(u.giant50){
    const a=x(u.x),b=y(u.y)
    ctx.strokeStyle='#ffe18f';ctx.lineWidth=3
    ctx.moveTo(a,b-13);ctx.lineTo(a+10,b);ctx.lineTo(a,b+13);ctx.lineTo(a-10,b);ctx.closePath()
  }else if(['hero','creep'].includes(u.kind))ctx.arc(x(u.x),y(u.y),size,0,2*Math.PI)
  else ctx.rect(x(u.x)-size,y(u.y)-size,size*2,size*2)
  ctx.stroke();ctx.fill()
  if(squad?.selected(u.id)){
    ctx.strokeStyle='#a9ffec';ctx.lineWidth=3;ctx.beginPath()
    ctx.arc(x(u.x),y(u.y),7,0,2*Math.PI);ctx.stroke()
  }
 }
 const cam=view.camera()
 ctx.strokeStyle='#fff';ctx.lineWidth=2
 ctx.strokeRect(x(cam.x-cam.w/2),y(cam.y+cam.h/2),cam.w*sx,cam.h*sy)
 ctx.restore()
}
function setupMap(){
 const m=$('minimap')
 const focus=e=>{
  const {left,top,width,height}=m.getBoundingClientRect()
  const [l,b,r,t]=BOUNDS
  const x=l+(e.clientX-left)/width*(r-l),y=t-(e.clientY-top)/height*(t-b)
  view.focus(Math.min(r,Math.max(l,x)),Math.min(t,Math.max(b,y)))
 }
 m.onpointerdown=e=>{
  if(squad?.pointOnMap()){
   const {left,top,width,height}=m.getBoundingClientRect()
   const [l,b,r,t]=BOUNDS
   squad.pick({x:Math.round(l+(e.clientX-left)/width*(r-l)),y:Math.round(t-(e.clientY-top)/height*(t-b))})
   return
  }
  m.setPointerCapture(e.pointerId);focus(e)
 }
 m.onpointermove=e=>{if(m.hasPointerCapture(e.pointerId))focus(e)}
}
function issue(action){
 if(selection||!state||ended||spectator())return
 const h=myHero(),i=action.index
 const capacity=action.type==='cast'&&h&&hero(h.code)?.skills[i]?
  summonNotice46(state,h,classicSkill(state,hero(h.code).skills[i],h.skillLevels[i]),h.skillLevels[i]):null
 if(['attack','move','cast','stop','auto','heal35'].includes(action.type))squad?.close()
 const err=online?send({type:'action',action}):command(state,slot,action)
 if(err)return toast(err)
 if(capacity&&!capacity.blocked)toast(capacity.message)
 if(!online)ranks50.order(action,slot)
 recording?.accepted(action)
 const cue={market30:'buy',classicShop:'buy',buy:'buy',sell:'buy',upgrade:'upgrade',order:'order',squad44:'order',auto:'order',heal35:'order'}[action.type]
 if(cue)sound(cue)
 if(action.type==='attack'||action.type==='move')voiceLine(myHero()?.code,action.type)
 if(!online){vision=null;updateHud()}
}
function castCost(h,d){return state.freeCast||toggleActive(state,h,d)?0:d.cost}
function aim(i){
 if(i!=null)squad?.close()
 pending=i;view.target(i)
 visible('aim',i!=null)
 if(i!=null){
  const h=myHero(),s=classicSkill(state,hero(h.code).skills[i],h.skillLevels[i]||1)
  const hint=s.allyTarget?'Chọn đồng minh hoặc nhấn lại để dùng cho mình':'Chọn mục tiêu'
  $('aim').textContent=`${s.name} · ${castCost(h,s)} MP · ${hint}   ×`
 }
}
function pick({x,y,target,site}){
 if(!state||dialog||spectator())return
 if(squad?.active())return squad.pick({x,y,target})
 if(pending!=null){issue({type:'cast',index:pending,x,y,target});aim(null);return}
 if(site!=null){
   if(!ended&&!selection)openMarket30({site,getState:()=>state,getHero:myHero,modal,issue,close,displayStore,toast})
   return
 }
 const u=state.units.find(e=>e.id===target)
 mobile?.clearLock()
 issue(u&&u.team!==myHero().team?{type:'attack',target}:{type:'move',x,y})
}
function skill(index){
 if(spectator())return
 const h=myHero(),s=classicSkill(state,hero(h.code).skills[index],h.skillLevels[index]||1)
 if(!h.skillLevels[index]||s.kind==='passive'){aim(null);return skillHud?.show(index)}
 const capacity=summonNotice46(state,h,s,h.skillLevels[index])
 if(capacity?.blocked){aim(null);return toast(capacity.message)}
 if(h.cd[index]>0)return toast('Hồi chiêu sau '+Math.ceil(h.cd[index])+'s')
 if(h.mp<castCost(h,s))return toast('Không đủ năng lượng.')
 if(pending===index||selfCast(s)){
  issue(s.allyTarget?{type:'cast',index,target:h.id}:{type:'cast',index});aim(null)
 }else aim(index)
}
function listItems(h,sell){
 return Array.from({length:6},(_,i)=>{
  const d=ruleItem(state.rules,item(h.items[i]))
  return `<button title="${d?esc(d.name+' · '+d.desc):'Ô trống'}" ${d&&sell?'data-sell="'+i+'"':sell?'disabled':d?.active?'data-active="'+i+'"':'data-bag="1"'}>${pic(d)}${sell&&d?'<small>Bán</small>':''}</button>`
 }).join('')
}
function displayStore(){
 if(!spectator())openStore({h:myHero(),getState:visibleState,modal,issue,toast,close,refresh:displayStore})
}
function shop(){
 if(dialog==='store')return close()
 displayStore()
}
function scores(){
 if(dialog==='board')return close()
 modal('board','Bảng điểm · Hạ / Chết','<div id="board"></div>')
 board.mount($('board'),visibleState(),displaySlot(),badges50())
}
function orders(){
 const options={group:'Tập trung',attack:'Tấn công',defend:'Phòng thủ',back:'Rút lui',follow:'Theo tôi',push:'Đẩy đường'}
 modal('command','Ra lệnh cho Bot',`<div class="pair">${Object.entries(options).map(([k,s])=>`<button data-order="${k}">${s}</button>`).join('')}</div>`)
}
function applyMix(){
 setEffectsVolume(opts.effectsVolume/100)
 setMuted(opts.muted)
 music.configure(opts.musicVolume,opts.muted)
}
const songLabels={
 War3XMainScreen:'The Frozen Throne',HumanX1:'Human',NightElfX1:'Night Elf',OrcX1:'Orc',UndeadX1:'Undead',
 IllidansTheme:'Illidan’s Theme',PursuitTheme:'Pursuit Theme',PH1:'PH1'
}
function refreshSong(){
 const label=$('song24')
 if(!label)return
 const track=music.status()
 const title=songLabels[track]||track
 if(label.textContent!==title)label.textContent=title
}
function audioPanel(){
 const slider=(key,title)=>`<label for="${key}">${title}<output id="${key}Read">${opts[key]}%</output>
  <input id="${key}" type="range" min="0" max="100" step="1" value="${opts[key]}"></label>`
 modal('audio24','Âm thanh',`<div class="mix24">
   <div class="now24">${icon('music')}<div><small>Nhạc nền</small><strong id="song24"></strong></div></div>
   ${slider('musicVolume','Nhạc nền')}
   ${slider('effectsVolume','Hiệu ứng và tiếng tướng')}
   <label class="check"><input id="silence24" type="checkbox" ${opts.muted?'checked':''}> Tắt tất cả âm thanh</label>
 </div>`)
 refreshSong()
}
function toggleSound(off){
 setting('muted',off)
 applyMix()
 const btn=$('mute')
 if(btn){
   btn.innerHTML=icon(off?'muted':'sound')
   btn.title=off?'Bật âm thanh':'Tắt âm thanh'
   btn.setAttribute('aria-label',btn.title)
 }
 refreshSong()
 if(!off)sound('click')
}
function homeOptions(){
 modal('options33','Tùy chọn',`<div class="pauseBody">
   ${install.button()}
   <button id="mix33">${icon('music')} Âm thanh</button>
   <button id="help33">${icon('help')} Hướng dẫn</button>
   <div class="tools">${iconBtn('fullscreen33','full','Toàn màn hình')}${iconBtn('sound33',opts.muted?'muted':'sound',opts.muted?'Bật âm thanh':'Tắt âm thanh')}</div>
 </div>`)
}
function openAutoSettings(){
 if(!state||spectator()||selection||ended)return
 aim(null)
 showAutoSettings({s:state,h:myHero(),modal,issue,close,toast})
}
function menu(){
 aim(null)
 modal('pause',online?'Tùy chọn':'Tạm dừng',`<div class="pauseBody"><button id="resume" class="cta">${icon('play')} Tiếp tục</button>
 ${install.button()}
 ${replay?'<p>Đang xem lại trận Solo</p>':state.watchClassic40?'<p>Đang xem bot · Cổ điển</p>':online?'<p>Trận đấu đang tiếp diễn</p>':`<button id="save">${icon('save')}Lưu trận</button>`}
 <label>Đồ họa<select id="quality">${options([['auto','Tự động'],['low','Thấp'],['medium','Trung bình'],['high','Cao'],['ultra','Ultra']],opts.quality)}</select></label>
 <label class="check"><input type="checkbox" id="showfps" ${opts.fps?'checked':''}> Hiện FPS</label>
 ${spectator()?'':'<button id="input19">Điều khiển</button><button id="autoSettings35">Auto đánh · Tự rút lui</button>'}
 <div class="tools">${toolbar(opts.muted)}</div><button id="quit">Rời trận</button></div>`)
}
function saveGame(){
 if(!state||online||ended||replay||state.watchClassic40)return
 const ok=save('solo',{state,slot,journal:recording?.data,rank50:ranks50.snapshot()})
 if(ok)storeRecording()
 toast(ok?'Đã lưu trận Solo.':'Không đủ chỗ để lưu trận.')
}

function dismiss(){
 if(dialog==='result')return
 if(dialog==='install33')return state?menu():homeOptions()
 if(dialog==='confirm'||(state&&(dialog==='help'||dialog==='audio24')))return menu()
 if(dialog)return close()
 if(!state)return
 if(squad?.active())return squad.cancel()
 if(pending!=null)aim(null)
 else menu()
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn){if(e.target===$('veil'))dismiss();return}
 const d=btn.dataset
 if(d.add33!=null){install.request();return}
 if(d.mode||btn.id==='start'||btn.id==='watchClassic40'||btn.id==='resume'||btn.id==='rejoin')install.hide()
 sound('click')
 if(d.mode){
  if(mode!==d.mode){
   if(session)return toast('Đang kết nối lại phòng…')
   disconnect();mode=d.mode
   endpoint=mode==='online'?onlineServer():serverDefault||saved('lanURL','')
   if(mode==='lan')lanHomeURL=endpoint
   pass=code=''
   home()
   if(mode!=='solo'&&endpoint)connect()
  }
  return
 }
 if(d.team!=null){
  const team=+d.team
  if(room){if(team!==mySlot()?.team)send({type:'change',team,ready:false})}
  else {setting('team',team);home()}
  return
 }
 if(d.pick50!=null){setting('pick50',+d.pick50);if(room)send({type:'pick50',pick:opts.pick50});home();return}
 if(d.size){setting('size',+d.size);home();return}
 if(d.rules){setting('rules',d.rules);home();return}
 if(d.hero)return chooseHero(d.hero)
 if(d.room&&mode==='lan')return lanMenu.select(d.room,d.peer||'')
 if(d.room)return network.joinOnline(d.room,pass)
 if(d.skill!=null)return skill(+d.skill)
 if(btn.id==='learnOpen')return learn()
 if(d.order){issue({type:'order',order:d.order});close();return}
 if(d.active!=null)return issue({type:'use',index:+d.active,item:myHero().items[+d.active]})
 if(d.practice){issue({type:'training',option:d.practice});close();return}
 if(d.bag)return shop()
 switch(btn.id){
  case 'practice19':modal('training','Luyện tập','<div class="pair"><button data-practice="level">Tăng 5 cấp</button><button data-practice="dummy">Gọi mục tiêu</button><button data-practice="unlimited">'+(state.freeCast?'Bật hồi chiêu':'Bỏ hồi chiêu')+'</button><button data-practice="reset">Đặt lại vị trí và HP</button></div>');break
  case 'later33':install.hide();break
  case 'options33':homeOptions();break
  case 'mix33':audioPanel();break
  case 'sound33':toggleSound(!opts.muted);homeOptions();break
  case 'help33':modal('help','Hướng dẫn',manual);break
  case 'openFame50':ranks50.open();break
  case 'profile24':openCareer({onName:name=>{setting('name',name);home()},onReplay:playReplay,hasReplay});break
  case 'replays24':library(modal,playReplay,hero);break
  case 'input19':mobile?.settings();break
  case 'network19':network.panel();break
  case 'invite19':network.invite();break
  case 'audio24':audioPanel();break
  case 'mute':toggleSound(!opts.muted);break
  case 'fullscreen33':case 'full':
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
    else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('Không thể vào toàn màn hình.'))
    else toast('Thiết bị không hỗ trợ toàn màn hình.')
    break
  case 'close':dismiss();break
  case 'help':modal('help','Hướng dẫn',manual);break
  case 'roster':roster();break
  case 'dice':{
    const free=pool(mySlot()?.team??opts.team).filter(h=>!room?.slots.some(s=>s.hero===h.id)&&!room?.bans?.includes(h.id))
    if(free.length)chooseHero(random(free).id);break
  }
  case 'lanRefresh':
    if(!endpoint&&serverDefault){endpoint=lanHomeURL=serverDefault;home()}
    if(endpoint)connect()
    else $('lanAdvanced').open=true
    break
  case 'refresh':connect();break
  case 'create':join(true);break
  case 'join':join(false,mode==='lan'?$('lanManualKey').value:pass);break
  case 'ready':send({type:'change',ready:!mySlot().ready});break
  case 'leave':case 'exit':exit();break
  case 'rejoin':{
   const p=saved('session')
   if(!p)break
   mode=p.mode;endpoint=p.endpoint
   home();connect({type:'resume',token:p.token});break
  }
  case 'watchClassic40':if(!state&&!room&&mode==='solo'&&opts.rules==='classic')solo(true);break
  case 'start':if(room)send({type:'start'});else solo();break
  case 'resume':{
   if(state)close()
   else{
    const copy=saved('solo')
    if(copy?.state){slot=copy.slot;migrateGame(copy.state);ranks50.resume(copy.rank50,copy.state);begin(copy.state,false,copy.journal)}
   }
   break
  }
  case 'portrait':case 'focus':view.follow();break
  case 'plus':view.zoom(1.25);break
  case 'minus':view.zoom(.8);break
  case 'menu':menu();break
  case 'quit':if(replay||state.watchClassic40)return exit();modal('confirm','Rời trận?',`<p>${online?'Bot sẽ tiếp quản tướng.':'Bạn có thể lưu trận trong menu trước khi rời.'}</p><div class="pair"><button id="cancel">Quay lại</button><button id="exit">Rời trận</button></div>`);break
  case 'cancel':menu();break
  case 'save':saveGame();break
  case 'shop':shop();break
  case 'scores':scores();break
  case 'orders':orders();break
  case 'aim':aim(null);break
  case 'autoSettings35':openAutoSettings();break
  case 'auto':case 'heal35':case 'stop':aim(null);mobile?.clearLock();issue({type:btn.id});break
 }
})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.dataset.slot!=null)send({type:'bot',slot:+el.dataset.slot,level:+el.value})
 if(el.id==='silence24')toggleSound(el.checked)
 if(el.id==='effectsVolume')sound('pick')
 if(el.id==='fog22')setting('fog',el.checked)
 if(el.id==='autoFill')setting('autoFill',el.checked)
 if(el.id==='level'){
   opts.botLevelChosen=true
   setting('level',+el.value)
 }
 if(el.id==='watch19')observe(+el.value)
 if(el.id==='showfps'){setting('fps',el.checked);visible('fps19',el.checked);meterStart=performance.now();sampleFrames=0}
 if(el.id==='quality'){setting('quality',el.value);view.quality(opts.quality)}
})
document.addEventListener('input',e=>{
 const {id,value}=e.target
 if(id==='musicVolume'||id==='effectsVolume'){
   setting(id,percent(+value,0))
   $(id+'Read').textContent=opts[id]+'%'
   applyMix()
   refreshSong()
   return
 }
 if(id==='endpoint'){endpoint=value.trim();if(mode==='lan')lanHomeURL=endpoint;if(!room){disconnect();list()}}
 if(id==='name')setting('name',value)
 if(id==='password')pass=value
 if(id==='code')code=value
})
document.addEventListener('keydown',e=>{
 if(selection||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.code==='Escape'){e.preventDefault();if(!e.repeat)dismiss();return}
 if(e.target.matches('input,select,textarea')||!state||ended)return
 if(e.code==='Tab'){e.preventDefault();if(!e.repeat&&!dialog)scores();return}
 if(e.code==='KeyB'&&dialog==='market30'){if(!e.repeat)displayStore();return}
 if(e.code==='KeyB'&&dialog==='store'){close();return}
 if(dialog)return
 if(e.code.startsWith('Arrow')){e.preventDefault();directions.add(e.code);return}
 if(e.repeat)return
 if(e.code==='KeyG'&&squad){squad.toggle();return}
 if(e.code==='Space'){e.preventDefault();view.follow();return}
 const idx=keys.indexOf(e.code.slice(3))
 if(e.code.startsWith('Key')&&idx>=0){if(e.shiftKey)learn(idx);else skill(idx);return}
 const id={KeyK:'learnOpen',KeyF:'auto',KeyH:'heal35',KeyX:'stop',KeyB:'shop',Equal:'plus',Minus:'minus'}[e.code]
 if(id)$(id).click()
})
document.addEventListener('keyup',e=>{
 directions.delete(e.code)
 if(e.code==='Tab'&&dialog==='board')close()
})
window.addEventListener('blur',()=>directions.clear())
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&!online&&state&&!dialog&&!ended)menu()
})
setInterval(()=>{
 if(socket?.readyState===WebSocket.OPEN&&!state&&!room&&mode==='online')send(listRequest())
},8000)
setInterval(()=>{
 if(mode==='lan'&&!state&&!room&&!document.hidden&&socket?.readyState===WebSocket.OPEN)send(listRequest())
},2000)
const network=initNetwork({send,connect,toast,modal,close,getEndpoint:()=>endpoint,getRoom:()=>room,getMode:()=>mode,join,home,
 setEndpoint(value,newMode,newCode){
   if(endpoint!==value||mode!==newMode){disconnect();pass=''}
   endpoint=value
   if(newMode)mode=newMode
   if(newCode!=null)code=newCode
   if(mode==='lan'){lanHomeURL=endpoint;lanMenu.reset(code)}
   home()
 }})
home()
const invited33=network.start()
install.offer(invited33||new URL(location.href).searchParams.has('room')||new URL(location.href).searchParams.has('join'))
