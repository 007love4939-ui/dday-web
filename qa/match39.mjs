import {createGame,step} from '../public/sim.js'
import {troops39 as t,spells39 as d} from '../public/creepData39.js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const size=1
const slots=[{id:0,team:0,bot:true,level:4},{id:5,team:1,bot:true,level:4}]
const s=createGame({rules:'classic',size,seed:123,slots,fog:true})
const casts={},units=new Set(),last={},start=performance.now()
let eId=0,peak=0,max=0
for(let i=0;s.winner===null&&i<3280;i++){
  step(s,1)
  for(const u of s.units){
    for(const k of ['x','y','hp','maxHp'])assert.ok(Number.isFinite(u[k]),u.id+' '+k+' '+s.time)
    if(u.troop39){
      units.add(u.mapCode)
      assert.ok(u.mp>=0&&u.mp<=u.maxMp,u.mapCode+' MP '+u.mp+'/'+u.maxMp)
      assert.equal(u.troop39,u.mapCode)
    }
  }
  for(const e of s.events){
    if(e.id<=eId)continue
    eId=e.id
    const k=e.skillId,u=s.units.find(v=>v.id===e.source)
    if(e.kind!=='skill'||!u?.troop39||!d[k])continue
    if(e.passive){casts[k]=(casts[k]||0)+1;continue}
    const key=k+'-'+u.id
    if(d[k].cd&&last[key]!=null)assert.ok(e.t-last[key]+1e-5>=d[k].cd,key+' '+e.t+' '+last[key])
    last[key]=e.t
    casts[k]=(casts[k]||0)+1
  }
  peak=Math.max(peak,s.units.length)
  if(i%120===0){
    const bytes=Buffer.byteLength(JSON.stringify(s))
    max=Math.max(max,bytes)
    console.log(s.time,s.wave,s.units.length,units.size,Object.keys(casts).length,bytes,Math.round(performance.now()-start))
  }
}
const summary={time:s.time,wave:s.wave,winner:s.winner,peak,max,seen:[...units].sort(),casts,elapsed:Math.round(performance.now()-start)}
writeFileSync('qa/results/match39.json',JSON.stringify(summary,null,2))
console.log(JSON.stringify(summary))
assert.ok(summary.time>=300)
if(s.time>3002)assert.ok(units.has('n02M')&&units.has('u00G'))
assert.ok(Object.keys(casts).length>=5)
