import {createGame,step} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {save} from './fixture.mjs'
import {Worker,workerData,parentPort} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
if(!parentPort){
 const runs=Number(process.argv[2]||6)
 const queue=['classic','fast'].flatMap(rules=>[1,2,3,5].flatMap(size=>Array.from({length:runs},(_,seed)=>({seed,size,rules}))))
 const results=[]
 const done=[]
 for(let i=0;i<Math.min(5, Math.max(1,availableParallelism()-2));i++){
   const worker=new Worker(new URL(import.meta.url),{workerData:i})
   const dispatch=()=>{if(queue.length)worker.postMessage(queue.shift());else worker.postMessage(null)}
   done.push(new Promise((resolve,reject)=>{
     worker.on('message',v=>{results.push(v);dispatch()})
     worker.on('error',reject)
     worker.on('exit',n=>n===0?resolve():reject(Error('worker failure')))
   }))
   dispatch()
 }
 await Promise.all(done)
 results.sort((a,b)=>a.rules.localeCompare(b.rules)||a.size-b.size||a.seed-b.seed)
 const summary={}
 for(const {rules,size,winner,duration} of results){
  const group=summary[rules+size]??={light:0,dark:0,timeout:0,durations:[]}
  group[['light','dark'][winner]||'timeout']++
  group.durations.push(Math.round(duration))
 }
 console.log(summary)
 await save('scrimmage',{summary,results})
}else{
 parentPort.on('message',cfg=>{
  if(!cfg){parentPort.close();return}
  const {size,seed,rules}=cfg
  let x=10+seed*9001+size*73047
  const rand=()=>((x=(Math.imul(1664525,x)+1013904223)>>>0)/4294967296)
  const slots=[0,1].flatMap(team=>{
   const pool=HEROES.filter(d=>d.team===team)
   return Array.from({length:size},(_,k)=>({id:team*5+k,hero:pool.splice(Math.floor(rand()*pool.length),1)[0].id,bot:true,team,level:seed%4}))
  })
  const s=createGame({slots,size,rules,seed:x})
  for(let i=0;i<2700&&s.winner==null;i++)step(s,1)
  parentPort.postMessage({...cfg,winner:s.winner,score:s.score,duration:s.time,heroes:slots.map(v=>v.hero)})
 })
}
