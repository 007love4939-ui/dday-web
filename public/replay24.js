// Fixed 50 ms simulation ticks with accepted player orders. No replay ever sends commands over a socket.
import {step,command,migrateGame} from './sim.js'
import {clock,esc} from './ui.js'

const clone=value=>JSON.parse(JSON.stringify(value))
const key='dday24:recordings',dbName='judgement-solo-24'
const num=n=>Number.isFinite(n)?n:0
// V33 custom recordings stored one order index per tick even when those
// ticks represented 25–100 ms. Restore timestamps without scaling live play.
function recordedInterval(data){
 const speed=data.initial.settings?.speed
 return speed>=.5&&speed<=2 ? .05*speed:.05
}
export function recorder(state,slot,saved){
 const id=saved?.id||Date.now().toString(36)+'-'+state.seed+'-'+slot
 const data=saved||{id,slot,initial:clone(state),orders:[],ticks:0}
 // Commands recorded before a V34 save was resumed still use the old bot toggle.
 if(saved&&state.autoVersion35&&!data.initial.autoVersion35)data.autoFrom35??={tick:data.ticks,index:data.orders.length}
 if(saved&&state.commanders36&&!data.initial.commanders36)data.guardsFrom36??={tick:data.ticks,index:data.orders.length}
 if(saved&&state.summonLimit46&&!data.initial.summonLimit46)data.summonsFrom46??={tick:data.ticks,index:data.orders.length}
 if(saved&&state.laneChase50&&!data.initial.laneChase50)data.chaseFrom50??=data.ticks
 if(saved&&recordedInterval(saved)!==.05)data.fixedFrom??=data.ticks
 if(saved&&state.ritual50!=null&&data.initial.ritual50==null)data.ritualFrom50??=data.ticks
 const checkpoints=[]
 return {
  data,
  accepted(action){data.orders.push([data.ticks,clone(action)])},
  tick(){
   data.ticks++
   if(data.ticks%1800===0){
     checkpoints.push({tick:data.ticks,index:data.orders.length,state:clone(state)})
     if(checkpoints.length>90)checkpoints.shift()
   }
  },
  capture(){
   const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
   return {...clone(data),checkpoints:[...checkpoints],date:Date.now(),name:h?.name||'Solo',hero:h?.code,
    time:state.time,winner:state.winner,score:state.score.slice(),size:state.size,rules:state.rules}
  }
 }
}

export function player(data){
 const legacy=recordedInterval(data),cut=data.fixedFrom??data.ticks
 const timeAt=n=>data.initial.time+Math.min(n,cut)*legacy+Math.max(0,n-cut)*.05
 const tickLength=()=>tick<cut?legacy:.05
 let tick=0,index=0,s=clone(data.initial)
 function orders(){
   const cutover=data.autoFrom35
   if(cutover&&tick===cutover.tick){
     while(index<cutover.index&&data.orders[index]?.[0]===tick)command(s,data.slot,data.orders[index++][1])
     s.autoVersion35=true
   }
   const guards=data.guardsFrom36
   if(guards&&tick===guards.tick&&!s.commanders36){
     while(index<guards.index&&data.orders[index]?.[0]===tick)command(s,data.slot,data.orders[index++][1])
     const hadLimit=s.summonLimit46
     const hadChase=s.laneChase50,hadRitual=s.ritual50!=null
     migrateGame(s)
     if(!hadLimit)delete s.summonLimit46
     if(!hadChase)delete s.laneChase50
     if(!hadRitual)delete s.ritual50
   }
   // Previously accepted orders in the same tick retain the original spell costs.
   const summons=data.summonsFrom46
   if(summons&&tick===summons.tick&&!s.summonLimit46){
     while(index<summons.index&&data.orders[index]?.[0]===tick)command(s,data.slot,data.orders[index++][1])
     s.summonLimit46=true
   }
   // Old saves only change how the next simulation step pursues a hero.
   if(tick===data.chaseFrom50)s.laneChase50=true
   if(tick===data.ritualFrom50)s.ritual50??=0
   while(index<data.orders.length&&data.orders[index][0]===tick)command(s,data.slot,data.orders[index++][1])
 }
 function seek(target){
  const end=Math.max(0,Math.min(data.ticks,Math.round(num(target))))
  let base=null
  for(const c of data.checkpoints||[])if(c.tick<=end&&(!base||c.tick>base.tick))base=c
  if(tick>end||(base&&base.tick>tick)){
    s=clone(base?.state||data.initial)
    tick=base?.tick||0
    index=base?.index||0
  }
  if(s.settings)s.settings.speed=1
  orders()
  while(tick<end){step(s,tickLength());tick++;orders()}
  return s
 }
 seek(0)
 return {data,seek,timeAt,get tickDuration(){return tickLength()},get state(){return s},get tick(){return tick},get done(){return tick>=data.ticks}}
}

export function recordings(){
 try{const a=JSON.parse(localStorage.getItem(key));return Array.isArray(a)?a.filter(r=>r&&typeof r.id==='string'):[]}catch{return []}
}
export const hasReplay=id=>recordings().some(r=>r.id===id)
function transaction(mode,action){
 return new Promise((resolve,reject)=>{
   const open=indexedDB.open(dbName,1)
   open.onupgradeneeded=()=>open.result.createObjectStore('games')
   open.onerror=()=>reject(open.error)
   open.onblocked=()=>reject(Error('Đang chờ bộ nhớ'))
   open.onsuccess=()=>{
    const db=open.result
    try{
     const tx=db.transaction('games',mode)
     const req=action(tx.objectStore('games'))
     tx.oncomplete=()=>resolve(req?.result)
     tx.onabort=()=>reject(tx.error)
    }catch(e){reject(e)}finally{db.close()}
   }
 })
}
export async function archive(game){
 const {orders,initial,checkpoints,...summary}=game
 const rows=[summary,...recordings().filter(r=>r.id!==game.id)]
 await transaction('readwrite',store=>{
   for(const r of rows.slice(5))store.delete(r.id)
   store.put(game,game.id)
 })
 localStorage.setItem(key,JSON.stringify(rows.slice(0,5)))
}
export async function readReplay(id){
 const data=await transaction('readonly',store=>store.get(id))
 if(!data?.initial?.units||!Array.isArray(data.orders)||!Number.isInteger(data.ticks))throw Error('Không tìm thấy bản ghi.')
 return player(data)
}

export function library(modal,play,hero){
 const rows=recordings()
 const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short'})
 const list=rows.map((r,i)=>'<button data-record="'+i+'"><b>'+esc(hero(r.hero)?.name||r.name)+'</b><span>'+esc(r.size)+'v'+esc(r.size)+' · '+esc(r.score?.join(' – '))+' · '+clock(r.time)+'</span><small>'+stamp.format(r.date)+(r.winner==null?' · Đang chơi':'')+'</small></button>').join('')
 modal('library24','Xem lại trận Solo','<p>Tự lưu 5 bản ghi gần nhất trên trình duyệt này khi lưu trận hoặc kết thúc trận Solo.</p><div id="games24">'+(list||'<p>Chưa có bản ghi.</p>')+'</div>')
 document.querySelectorAll('#games24 [data-record]').forEach(b=>b.onclick=()=>play(rows[b.dataset.record].id))
}
export function replayBar(replay,seek,leave){
 const el=document.createElement('div')
 el.id='playback24'
 el.innerHTML='<button id="toggle24">Dừng</button><input type="range" aria-label="Tua trận" min="0" max="'+replay.data.ticks+'" value="0"><output></output><button id="leave24">Về sảnh</button>'
 const [toggle,range,out,exit]=el.children
 let dragging=false
 range.oninput=()=>{dragging=true;out.textContent=clock(replay.timeAt(Number(range.value)))}
 range.onchange=()=>{dragging=false;seek(Number(range.value))}
 range.onpointercancel=()=>{dragging=false}
 toggle.onclick=()=>{
   if(replay.done){seek(0);replay.paused=false}
   else replay.paused=!replay.paused
 }
 exit.onclick=leave
 document.getElementById('hud').append(el)
 return ()=>{
   toggle.textContent=replay.done?'Từ đầu':replay.paused?'Tiếp':'Dừng'
   if(!dragging){
     range.value=replay.tick
     out.textContent=clock(replay.state.time)+' / '+clock(replay.data.time)
   }
 }
}
