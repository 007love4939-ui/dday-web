import { createGame,step } from '../public/sim.js'
import { HEROES } from '../public/data.js'
import { save } from './fixture.mjs'
const pools=[0,1].map(t=>HEROES.filter(h=>h.team===t))
const stats=[]
for(const rules of ['classic','fast'])for (const size of [1,2,3,5])for(const seed of [0,1,2]){
 const slots=pools.flatMap((p,team)=>Array.from({length:size},(_,k)=>({team,bot:true,id:team*5+k,level:seed+1,hero:p[(seed*13+k)%p.length].id})))
 const s=createGame({slots,size,rules,seed:seed*1000+size})
 let maxN=0
 for(let i=0;i<2700&&s.winner==null;i++){
  step(s,1)
  maxN=Math.max(maxN,s.units.length)
  if(s.units.some(u=>!Number.isFinite(u.x+u.y+u.hp)))throw Error('Invalid numeric state')
 }
 const res={rules,size,seed,score:s.score,duration:s.time,winner:s.winner,maxN}
 console.log(res.rules,size,seed,res.score,res.duration,res.winner,maxN)
 stats.push(res)
}
await save('balance',stats)
