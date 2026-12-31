// Compare two identical line-ups and seeds on the original 20 Hz simulation.
// Walked distance is measured relative to the enemy's *previous* position so
// an opponent moving on its own cannot count as a successful retreat.
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const path=resolve(process.argv[2]||'.')
const {createGame,step}=await import(pathToFileURL(resolve(path,'public/sim.js')))
const {version}=JSON.parse(await readFile(resolve(path,'package.json'),'utf8'))
const seconds=Number(process.argv[3]||360)
const rules=process.argv[4]||'classic'
assert.ok(['classic','botbattle'].includes(rules))
const report=[]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const duos=[['Emoo','Uear'],['Hmkg','Nbrn'],['Hamg','Ulic']]
for(const size of [1,3,5])for(let seed=0;seed<3;seed++){
 const players=[duos[seed],duos[(seed+1)%3],duos[(seed+2)%3],['H00S','Oshd'],['Eill','Uktl']]
 const slots=players.slice(0,size).flatMap((pair,i)=>pair.map((hero,team)=>({id:i+team*5,team,hero,level:4,bot:true,name:hero})))
 const s=createGame({rules,size,slots,seed:3100+seed,fog:true})
 const heroes=s.units.filter(h=>h.kind==='hero')
 assert.equal(heroes.length,size*2)
 const before=new Map()
 let back=0,forward=0,cycle=0,combat=0,shots=0,stops=0
 const last=new Map()
 for(let j=1;j<=seconds*20&&s.winner==null;j++){
   step(s,.05)
   if(j%4)continue
   for(const h of heroes){
     assert.ok(Number.isFinite(h.x+h.y+h.hp))
     const v=heroes.filter(v=>v.hp>0&&v.team!==h.team&&distance(v,h)<780).sort((a,b)=>distance(a,h)-distance(b,h))[0]
     const p=before.get(h.id)
     if(v&&p&&h.hp>0&&p.hp>0&&p.v.id===v.id&&distance(h,p)<135){
       combat++
       const delta=distance(h,p.v)-distance(p,p.v)
       if(h.swings>p.swings)shots++
       if(distance(h,p)<4&&!h.stun&&!h.root&&!h.windup)stops++
       if(delta>22&&p.attackAt>s.time-.2){
         back++
         last.set(h.id,{time:s.time,swings:h.swings,id:v.id})
       }
       if(delta< -22)forward++
       const prev=last.get(h.id)
       if(prev&&h.swings>prev.swings&&s.time-prev.time<=2.6&&prev.id===v.id){
         cycle++
         last.delete(h.id)
       }
     }
     if(!v||h.hp<=0){before.delete(h.id);last.delete(h.id)}
     else before.set(h.id,{x:h.x,y:h.y,hp:h.hp,attackAt:h.attackAt,v:{id:v.id,x:v.x,y:v.y},swings:h.swings||0})
   }
 }
 const sum=k=>heroes.reduce((n,h)=>n+(h[k]||0),0)
 const row={version,rules,fog:s.fog,size,seed,seconds:s.time,combat,back,forward,cycle,shots,stops,deaths:sum('deaths'),kills:sum('kills'),farm:sum('farm'),damage:Math.round(sum('damageDone')),swings:sum('swings'),tactics:s.botStats}
 console.log(JSON.stringify({...row,tactics:undefined}))
 report.push(row)
}
await mkdir('qa/results',{recursive:true})
await writeFile('qa/results/'+rules+'-matches-'+version+'-'+seconds+'.json',JSON.stringify(report,null,2)+'\n')
