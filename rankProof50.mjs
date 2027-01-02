// Only the start ticket and the identity associated with it belong to the HTTP
// layer. The verifier consumes a roster and an input stream, never a save,
// client scoreboard, replay checkpoint or client-reported result.
import {createHash} from 'node:crypto'
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {HEROES} from './public/data.js'
import {parseSquad44} from './public/squad44.js'
import {validLimit, clearAuto} from './public/auto35.js'
import {deposit30} from './public/trade30.js'

const teams = new Map(HEROES.map(h=>[h.id,h.team]))
const maxTicks = 3 * 3600 * 20
const maxOrders = 100000
const maxBytes = 8 * 1024 * 1024
const timeoutMs = 150000
const maxQueued = 10
const invalid = (message='Bản ghi trận đấu không hợp lệ.') => Object.assign(new Error(message),{code:'RANK_INVALID'})
const busy = () => Object.assign(new Error('Máy chủ đang bận xác minh trận đấu. Vui lòng thử lại.'),{code:'RANK_BUSY'})
const integer = (n,lo,hi)=>Number.isSafeInteger(n) && n>=lo && n<=hi
const flag = n=>typeof n==='boolean'
const string = (s,len)=>typeof s==='string' && s.length<=len
const only = (v,keys)=>v && typeof v==='object' && Object.getPrototypeOf(v)===Object.prototype &&
  Object.keys(v).every(k=>keys.includes(k))

// Keep the same command vocabulary as the room parser, but reject extra
// properties as well. The simulation checks ownership, costs and cooldowns.
function actionAllowed(a,network){
  if(!a || typeof a.type!=='string')return false
  const fields=(...keys)=>only(a,['type',...keys])
  const {x,y,index,target,item}=a
  const point=Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<100000&&Math.abs(y)<100000
  switch(a.type){
    case 'takeover50':
      return network && fields('enabled','temporary') && flag(a.enabled) && flag(a.temporary) &&
        (a.enabled || !a.temporary)
    case 'squad44': {
      const op=parseSquad44(a)
      return !!op && only(a,Object.keys(op))
    }
    case 'auto': case 'heal35': case 'stop': return fields()
    case 'retreat35': return fields('limit') && validLimit(a.limit)
    case 'move': return fields('x','y') && point
    case 'attack':
      return fields('target','only') && Number.isSafeInteger(target) &&
        (a.only===undefined || a.only==='tower' || a.only==='creep')
    case 'cast':
      return fields('index','x','y','target') && integer(index,0,3) &&
        (target==null || Number.isSafeInteger(target)) && (point || x===undefined&&y===undefined)
    case 'upgrade':
      return fields('index','expectedRank') && integer(index,0,4) &&
        (a.expectedRank===undefined || Number.isSafeInteger(a.expectedRank))
    case 'use': case 'sell':
      return fields('index','item') && integer(index,0,5) && (item===undefined || string(item,64))
    case 'market30':
      return fields('site','item') && string(a.site,16) && /^[a-zA-Z0-9_-]{4,16}$/.test(a.site) &&
        string(item,24) && /^[a-zA-Z0-9_-]{3,24}$/.test(item)
    case 'classicShop':
      if(a.op==='buy')return fields('op','item') && string(item,64)
      return a.op==='transfer' && fields('op','target','gold','wood') && integer(target,0,9) &&
        [a.gold,a.wood].every(n=>Number.isSafeInteger(n)&&n>=0)
    case 'craft': case 'buy': return fields('item') && string(item,64)
    case 'order': return fields('order') && ['group','attack','defend','back','follow','push'].includes(a.order)
    default: return false
  }
}

function validateRoster(config,slot,pick){
  if(!only(config,['mode','rules','size','seed','fog','slots']))throw invalid()
  const {mode,rules,size,seed,slots,fog}=config
  const solo=mode==='solo', survival=rules==='survival', prediction=rules==='botbattle'
  if(!['solo','lan','online'].includes(mode) || ![1,2,3,5].includes(size) ||
     !['classic','fast','random','mid','botbattle','survival'].includes(rules) ||
     (survival&&!solo) || !integer(seed,0,0xffffffff) || !flag(fog) ||
     !Array.isArray(slots) || slots.length!==size*(survival?1:2))throw invalid()
  const ids=new Set(), heroes=new Set(), humans=new Set(), counts=[0,0]
  for(const s of slots){
    if(!only(s,['id','team','hero','level','bot','name']) || !integer(s.id,0,9) || ids.has(s.id) ||
       s.team!==Math.floor(s.id/5) || teams.get(s.hero)!==s.team || heroes.has(s.hero) ||
       (s.level!==undefined&&!integer(s.level,0,4)) || !flag(s.bot) ||
       (s.name!==undefined&&!string(s.name,64)))throw invalid()
    ids.add(s.id)
    heroes.add(s.hero)
    counts[s.team]++
    if(!s.bot)humans.add(s.id)
  }
  if(counts[0]!==size || counts[1]!== (survival?0:size))throw invalid()
  if(prediction){
    if(humans.size || slot!==-1 || !integer(pick,0,1))throw invalid()
  }else if(pick!=null || !humans.has(slot) || (solo&&humans.size!==1))throw invalid()
  return humans
}

export function validate50(proof){
  if(!only(proof,['config','slot','pick','ticks','orders']))throw invalid()
  const {config,slot,pick,ticks,orders}=proof
  if(!integer(ticks,0,maxTicks) || !Array.isArray(orders) || orders.length>maxOrders)throw invalid()
  const humans=validateRoster(config,slot,pick)
  const disconnected=new Set()
  let previous=0
  for(const entry of orders){
    if(!Array.isArray(entry) || entry.length!==3)throw invalid()
    const [at,id,a]=entry
    if(!integer(at,previous,ticks-1) || !humans.has(id) || !actionAllowed(a,config.mode!=='solo'))throw invalid()
    if(a.type==='takeover50'){
      if(!a.enabled)disconnected.delete(id)
      else if(a.temporary)disconnected.add(id)
      else humans.delete(id)
    }else if(disconnected.has(id))throw invalid()
    previous=at
  }
  if(slot!==-1 && !humans.has(slot))throw invalid('Người chơi đã rời trận.')
  if(Buffer.byteLength(JSON.stringify(proof))>maxBytes)throw invalid('Bản ghi trận đấu quá lớn.')
  return true
}

// Keep this in sync with release() and takeover() in server.mjs. The server
// records a single event for a permanent departure, including the gold deposit.
function takeover(s,h,a,command){
  if(a.enabled && !a.temporary && s.rules==='classic')deposit30(s,h)
  h.bot=a.enabled
  clearAuto(h)
  h.temporaryBot=a.temporary
  h.thinkAt=0
  if(!a.enabled)command(s,h.slot,{type:'stop'})
}

const combat=['kills','deaths','assists','towers','farm','earned','damageDone','healingDone']
const extras=['firstBlood','doubleKills','tripleKills','rampages','maxSummons','stopKills','maxDeficit']
const emptyStats=()=>Object.fromEntries([...combat,...extras].map(k=>[k,0]))

function track(s,heroes,summonLimit,summonRoom){
  const stats=new Map(heroes.map(h=>[h.slot,emptyStats()]))
  let first=true, lastUid=-1
  const stopCounts=new Map()
  // The event ring holds only 24 entries, and two players can have the same
  // name. Observe kills at emission and identify the owner by the increment
  // already made by sim.die(). Preserve every event and the ring's behavior.
  Object.defineProperty(s.events,'push',{value(e){
    if(e.kind==='kill'){
      for(const h of heroes){
        const row=stats.get(h.slot)
        row.maxDeficit=Math.max(row.maxDeficit,s.score[1-h.team]-s.score[h.team])
        if(h.kills<=row.kills)continue
        row.kills=h.kills
        if(first){row.firstBlood=1;first=false}
        if(h.streak===2)row.doubleKills++
        else if(h.streak===3)row.tripleKills++
        else if(h.streak>3)row.rampages++
        const active=(s.fields41||[]).filter(f=>f.caster===h.id && f.start<=s.time && f.end>s.time && (e.x-f.x)**2+(e.y-f.y)**2<=f.radius**2).map(f=>'area:'+f.start)
        if(h.freezeAura41>s.time)active.push('aura:'+h.freezeAura41)
        for(const stop of active){
          const key=h.id+':'+stop
          const count=(stopCounts.get(key)||0)+1
          stopCounts.set(key,count)
          row.stopKills=Math.max(row.stopKills,count)
        }
      }
    }
    return Array.prototype.push.call(this,e)
  }})
  return {
    stats,
    // New units receive monotonically increasing IDs. Boarding and unloading
    // do not change the count, as summonRoom46 includes transported units.
    countUnits(){
      if(s.uid===lastUid)return
      lastUid=s.uid
      for(const h of heroes){
        const row=stats.get(h.slot)
        row.maxSummons=Math.max(row.maxSummons,summonLimit-summonRoom(s,h))
      }
    }
  }
}

async function simulate({config,ticks,orders}){
  const {createGame,step,command}=await import('./public/sim.js')
  const {summonLimit46,summonRoom46}=await import('./public/abilities.js')
  const s=createGame(config)
  const heroes=s.units.filter(h=>h.kind==='hero')
  const seats=new Map(heroes.map(h=>[h.slot,h]))
  const tracker=track(s,heroes,summonLimit46,summonRoom46)
  let index=0
  for(let tick=0;tick<ticks;tick++){
    if(s.winner!==null)throw invalid()
    while(orders[index]?.[0]===tick){
      const [,slot,a]=orders[index++]
      if(a.type==='takeover50')takeover(s,seats.get(slot),a,command)
      else if(command(s,slot,a))throw invalid('Bản ghi chứa lệnh không thể thực hiện.')
      tracker.countUnits()
    }
    step(s,.05)
    tracker.countUnits()
  }
  if(!integer(s.winner,0,1) || index!==orders.length || s.time!==ticks/20)throw invalid('Trận chưa kết thúc hợp lệ.')
  const base={mode:config.mode,rules:s.rules,size:s.size,time:s.time,score:s.score,wave:s.wave,
    survivalCleared:s.survival?.cleared||0,survivalKills:s.survival?.kills||0,survivalBosses:s.survival?.bosses||0}
  if(s.rules==='botbattle'){
    return [0,1].map(team=>({...base,...emptyStats(),team,win:team===s.winner,botPick:true,heroId:null,level:0}))
  }
  return Object.fromEntries(config.slots.filter(slot=>!slot.bot).map(({id})=>{
    const h=seats.get(id), row=tracker.stats.get(id)
    for(const k of combat){
      if(!Number.isFinite(h[k]) || h[k]<0)throw invalid()
      row[k]=Math.floor(h[k])
    }
    return [id,{...base,...row,team:h.team,win:h.team===s.winner,botPick:false,heroId:h.code,level:h.level}]
  }))
}

if(!isMainThread && workerData?.rankProof50){
  try{
    parentPort.postMessage({rows:await simulate(JSON.parse(workerData.rankProof50))})
  }catch(e){
    parentPort.postMessage({error:e.code==='RANK_INVALID'?e.message:'Không thể xác minh bản ghi trận đấu.'})
  }
}

// One simulation at a time. All participants in a LAN game share a single
// verification, even if they submit from different browsers a moment apart.
// Cache only verified, compact rows, never the game, ticket or player tokens.
const queue=[], pending=new Map(), verified=new Map()
let active=false
function runNext(){
  if(active || !queue.length)return
  const job=queue.shift()
  active=true
  let worker, timer, message
  function finish(){
    clearTimeout(timer)
    active=false
    pending.delete(job.key)
    if(message?.rows){
      if(verified.size>=64)verified.delete(verified.keys().next().value)
      verified.set(job.key,{until:Date.now()+300000,rows:message.rows})
      job.resolve(message.rows)
    }else if(message?.error)job.reject(invalid(message.error))
    else job.reject(busy())
    runNext()
  }
  if(Date.now()>job.deadline)return finish()
  try{
    worker=new Worker(new URL(import.meta.url),{execArgv:[],
      workerData:{rankProof50:job.payload},resourceLimits:{maxOldGenerationSizeMb:112,maxYoungGenerationSizeMb:16}})
    job.payload=null
    worker.once('message',m=>{message=m})
    worker.once('error',()=>{message=null})
    worker.once('exit',finish)
    timer=setTimeout(()=>{void worker.terminate()},timeoutMs)
  }catch{finish()}
}

function requestSimulation(payload){
  const key=createHash('sha256').update(payload).digest('hex')
  const cached=verified.get(key)
  if(cached && cached.until>Date.now())return cached.rows
  if(pending.has(key))return pending.get(key)
  if(queue.length>=maxQueued)throw busy()
  const result=new Promise((resolve,reject)=>{
    queue.push({key,payload,resolve,reject,deadline:Date.now()+timeoutMs})
  })
  pending.set(key,result)
  runNext()
  return result
}

export async function verify50(proof){
  validate50(proof)
  const {config,slot,pick,ticks,orders}=proof
  if(!ticks)throw invalid('Trận chưa bắt đầu.')
  // Serialize before yielding so callers cannot swap orders or identities
  // while a worker is queued. Slot and pick are bound by the start ticket.
  const rows=await requestSimulation(JSON.stringify({config,ticks,orders}))
  const row=rows[slot===-1?pick:slot]
  if(!row)throw invalid()
  return structuredClone(row)
}
