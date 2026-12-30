// Run from Judgement-V19 with Node 22+. The exact gameplay modules and tick interval
// are used. The worker pool never launches browsers or external game servers.
import { Worker, workerData, parentPort, isMainThread } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { dirname, resolve, relative } from 'node:path'
import assert from 'node:assert/strict'

const self=fileURLToPath(import.meta.url)
const root=resolve(dirname(self),'..')
const modes=['classic','fast'], sizes=[1,2,3,5]
const groupLabel=r=>r.rules+' '+r.size+'v'+r.size+' L'+r.difficulty
const rate=(n,total)=>total?Math.round(10000*n/total)/100:null

// Include every local simulation module in a checkpoint identity. Keep the fixture
// itself in that identity so changes to the sampling method also invalidate it.
function revision(){
  const files=new Set([self])
  const scan=name=>{
    if(files.has(name))return
    files.add(name)
    const src=readFileSync(name,'utf8')
    for(const m of src.matchAll(/(?:from\s*|import\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g)){
      scan(resolve(dirname(name),m[1]))
    }
  }
  scan(resolve(root,'public/sim.js'))
  scan(resolve(root,'public/data.js'))
  const hash=createHash('sha256')
  for(const f of [...files].sort()) hash.update(relative(root,f).replaceAll('\\','/')).update('\0').update(readFileSync(f)).update('\0')
  return hash.digest('hex')
}

function options(args){
  const cfg={matches:1000,seed:199019,seconds:3600,workers:Math.max(1,Math.min(5,availableParallelism()-2)),tiers:5,tag:'balance',resume:false}
  for(let i=0;i<args.length;i++){
    const key=args[i]
    if(key==='--resume'){cfg.resume=true;continue}
    if(key==='--tag'){
      cfg.tag=args[++i]
      assert(typeof cfg.tag==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(cfg.tag),'Invalid --tag')
      continue
    }
    const bounds=new Map([['matches',10000],['seed',4294967295],['seconds',7200],['workers',Math.min(8,availableParallelism())],['tiers',5]])
    const k=key.slice(2), value=Number(args[++i])
    assert(key.startsWith('--')&&bounds.has(k)&&Number.isSafeInteger(value)&&value>=1&&value<=bounds.get(k),'Invalid '+key)
    cfg[k]=value
  }
  return cfg
}

// Interleave eight mode/size pairs before repeating. Every 40 games at five
// difficulties covers each combination exactly once. No duplicate picks per side.
function sample(index,params,HEROES){
  const rules=modes[index%2]
  const size=sizes[(index>>1)%sizes.length]
  const difficulty=(Math.floor(index/8)+Math.floor(index/2)%4)%params.tiers
  let x=(params.seed+Math.imul(index+1,0x9e3779b9))>>>0
  const next=()=>{
    x=(x+0x6D2B79F5)>>>0
    let z=Math.imul(x^(x>>>15),1|x)
    z^=z+Math.imul(z^(z>>>7),61|z)
    return (z^(z>>>14))>>>0
  }
  const seed=next()
  const slots=[0,1].flatMap(team=>{
    const pool=HEROES.filter(h=>h.team===team)
    return Array.from({length:size},(_,i)=>({
      id:team*5+i,team,bot:true,level:difficulty,
      hero:pool.splice(Math.floor(next()/4294967296*pool.length),1)[0].id
    }))
  })
  return {index,seed,rules,size,difficulty,heroes:slots.map(s=>s.hero),slots}
}

async function simulate(){
  const {params,source}=workerData
  assert.equal(revision(),source,'Source changed before worker start')
  const {createGame,step}=await import('../public/sim.js')
  const {HEROES}=await import('../public/data.js')
  assert.equal(revision(),source,'Source changed during module loading')
  parentPort.on('message',index=>{
    if(index===null)return parentPort.close()
    const {slots,...info}=sample(index,params,HEROES)
    let s,maxUnits=0
    try{
      s=createGame({slots,size:info.size,rules:info.rules,seed:info.seed})
      assert.equal(s.rules,info.rules)
      const players=s.units.filter(u=>u.kind==='hero').sort((a,b)=>a.slot-b.slot)
      assert.equal(players.length,slots.length)
      for(let k=0;k<players.length;k++){
        assert.equal(players[k].code,slots[k].hero)
        assert.equal(players[k].difficulty,info.difficulty,'Difficulty differs from requested '+info.difficulty)
        assert(players[k].bot)
      }
      for(let t=0;t<params.seconds&&s.winner===null;t++){
        const prev=s.time
        step(s,1) // the public API subdivides this into twenty fixed updates
        if(!Number.isFinite(s.time)||s.time<=prev)throw Error('Clock stopped advancing')
        if(s.units.length>2000)throw Error('Unit count exceeded safety limit')
        maxUnits=Math.max(maxUnits,s.units.length)
        for(const u of s.units)if(!Number.isFinite(u.x+u.y+u.hp+u.maxHp+u.damage))throw Error('Nonfinite unit '+u.code+' @ '+s.time)
        for(const h of players)if(!Number.isFinite(h.mp+h.gold+h.wood+h.level+h.xp))throw Error('Nonfinite hero '+h.code+' @ '+s.time)
      }
      if(![0,1,null].includes(s.winner))throw Error('Invalid winner')
      if(s.winner===null&&s.time<params.seconds-0.001)throw Error('Unexpected clock drift')
      const lives=s.units.filter(u=>u.kind==='base'&&u.hp>0)
      if(s.winner!==null&&(lives.length!==1||lives[0].team!==s.winner))throw Error('Base and winner disagree')
      if(!s.score.every(n=>Number.isFinite(n)&&n>=0))throw Error('Invalid score')
      parentPort.postMessage({...info,status:s.winner===null?'timeout':'win',winner:s.winner,
        duration:s.time,score:s.score,maxUnits,waves:s.wave,levels:players.map(h=>h.level)})
    }catch(error){
      parentPort.postMessage({...info,status:'error',winner:null,duration:s?.time??null,maxUnits,
        error:(error.stack||String(error)).replaceAll(root,'<root>').slice(0,1200)})
    }
  })
}

function stats(rows){
  const valid=rows.filter(r=>r.status==='win')
  const light=valid.filter(r=>r.winner===0).length, dark=valid.length-light
  const durations=valid.map(r=>r.duration).sort((a,b)=>a-b)
  const p=x=>durations[Math.ceil(x*valid.length)-1]??null
  return {sample:rows.length,light,dark,lightPctOfDecided:rate(light,valid.length),
    timeout:rows.filter(r=>r.status==='timeout').length,errors:rows.filter(r=>r.status==='error').length,
    p50Seconds:p(.5),p95Seconds:p(.95),maxSeconds:p(1),
    maxUnitsObserved:rows.reduce((n,r)=>Math.max(n,r.maxUnits||0),0)}
}
function groups(rows,key){
  const data=new Map()
  for(const r of rows){
    const label=key(r)
    if(!data.has(label))data.set(label,[])
    data.get(label).push(r)
  }
  return Object.fromEntries([...data.keys()].sort().map(label=>[label,stats(data.get(label))]))
}
function summary(rows){
  const heroes=new Map()
  for(const r of rows){
    if(r.status!=='win')continue
    r.heroes.forEach((id,k)=>{
      if(!heroes.has(id))heroes.set(id,{team:k<r.size?0:1,games:0,wins:0})
      const h=heroes.get(id)
      h.games++
      h.wins+=Number(h.team===r.winner)
    })
  }
  return {total:stats(rows),modes:groups(rows,r=>r.rules),difficulty:groups(rows,r=>r.difficulty),
    teams:groups(rows,r=>r.rules+' '+r.size+'v'+r.size),combinations:groups(rows,groupLabel),
    heroAppearances:Object.fromEntries([...heroes].sort(([a],[b])=>a<b?-1:1))}
}
async function run(){
  if(process.argv.includes('--help')){
    console.log('node qa/stress19.mjs [--matches 1000] [--workers 5] [--seconds 3600] [--seed 199019] [--tiers 5] [--tag balance] [--resume]')
    return
  }
  const {workers,tag,resume,...params}=options(process.argv.slice(2))
  const source=revision(), node=process.version
  const directory=resolve(root,'qa/results')
  mkdirSync(directory,{recursive:true})
  const target=resolve(directory,'stress19-'+tag+'.json')
  const results=new Map()
  if(resume){
    const old=JSON.parse(readFileSync(target,'utf8'))
    assert.equal(old.source,source,'Source has changed, use a clean run')
    assert.equal(old.node,node)
    assert.deepEqual(old.params,params)
    for(const row of old.results)if(row.status!=='error'){
      assert(Number.isInteger(row.index)&&row.index>=0&&row.index<params.matches)
      results.set(row.index,row)
    }
  }
  const queue=Array.from({length:params.matches},(_,i)=>i).filter(i=>!results.has(i))
  let next=0, initial=results.size, last=0, errors=0
  const start=Date.now()
  const pool=[]
  function checkpoint(){
    const rows=[...results.values()].sort((a,b)=>a.index-b.index)
    const stats=summary(rows)
    const complete=results.size===params.matches
    const payload={source,node,params,complete,summary:stats,results:rows}
    const tmp=target+'.'+process.pid+'.tmp'
    writeFileSync(tmp,JSON.stringify(payload)+'\n')
    renameSync(tmp,target)
    const seconds=(Date.now()-start)/1000
    const eta=rows.length>initial?Math.ceil(seconds*(params.matches-rows.length)/(rows.length-initial)):null
    console.log('stress19',rows.length+'/'+params.matches,'wins',stats.total.light,stats.total.dark,
      'timeouts',stats.total.timeout,'errors',stats.total.errors,'ETA(s)',eta)
    if(complete){console.table(stats.teams);console.log(target)}
    last=Date.now()
  }
  console.log('stress19',source.slice(0,12),params,'workers',workers,'resumed',initial)
  if(!queue.length){checkpoint();return}
  try{
    const jobs=Array.from({length:Math.min(workers,queue.length)},()=>new Promise((done,fail)=>{
      const worker=new Worker(import.meta.url.startsWith('file:')?new URL(import.meta.url):self,
        {workerData:{params,source},resourceLimits:{maxOldGenerationSizeMb:192}})
      pool.push(worker)
      let timer,index
      const dispatch=()=>{
        index=queue[next++]
        if(index===undefined)return worker.postMessage(null)
        timer=setTimeout(()=>fail(Error('Timed out after 600 s at match '+index)),600000)
        worker.postMessage(index)
      }
      worker.on('message',row=>{
        clearTimeout(timer)
        try{
          assert.equal(row.index,index)
          results.set(index,row)
          if(row.status==='error'&&++errors<=3) console.error('Match',index,row.error)
          if(results.size<params.matches&&(Date.now()-last>=15000||results.size%100===0))checkpoint()
          if(errors>=10&&errors===results.size-initial)throw Error('All initial simulations failed')
          dispatch()
        }catch(error){fail(error)}
      })
      worker.once('error',fail)
      worker.once('exit',code=>{clearTimeout(timer);if(code!==0)fail(Error('Worker exit '+code));else done()})
      dispatch()
    }))
    await Promise.all(jobs)
    assert.equal(results.size,params.matches)
  }finally{
    await Promise.allSettled(pool.map(w=>w.terminate()))
    checkpoint()
  }
  assert.equal(revision(),source,'Source changed since launch. Run again for the current version.')
  if(errors)process.exitCode=1
}
if(isMainThread)await run()
else await simulate()
