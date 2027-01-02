import {createGame,step} from '../public/sim.js'
import {writeFileSync, mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const size=+(process.argv[2]||1),limit=+(process.argv[3]||4200)
const seed=+(process.argv[4]||123)
const slots=[0,1].flatMap(team=>Array.from({length:size},(_,i)=>({id:team*5+i,team,bot:true,level:4})))
const s=createGame({rules:'classic',size,seed,slots,fog:true})
const heroes=s.units.filter(u=>u.kind==='hero')
const report={size,seed,fog:s.fog,heroes:heroes.map(u=>u.code),snapshots:[],first:{},peak:0}
const start=performance.now()
const keys=['waitWave','waveStep','saveWave','waitBolt','focusSeer','spreadJudge','convoy','protectSiege','lastHit','protect','lure','ambush','rescue','siege','judge','retreat']
mkdirSync('qa/results',{recursive:true})
for(let i=0;s.winner===null&&i<limit;i++){
  step(s,1)
  for(const u of s.units){
    if(![u.hp,u.x,u.y,u.maxHp].every(Number.isFinite))throw Error('Non-finite unit '+u.id+' at '+s.time)
  }
  for(const k of keys)if(s.botStats?.[k]&&report.first[k]===undefined)report.first[k]=s.time
  report.peak=Math.max(report.peak,s.units.length)
  if(i%240===0||s.winner!==null||i===limit-1){
    const v={time:s.time,units:s.units.length,wave:s.wave,keep:s.units.filter(u=>u.kind==='base').map(u=>Math.round(u.hp)),heroes:heroes.map(u=>[u.level,u.farm,u.deaths,u.tactic])}
    report.snapshots.push(v)
    console.log(s.time,v.keep.join('/'),s.wave,Math.round((performance.now()-start)/1000))
  }
}
Object.assign(report,{time:s.time,winner:s.winner,stats:s.botStats,elapsed:Math.round(performance.now()-start)})
writeFileSync('qa/results/match40-'+size+'v'+size+'.json',JSON.stringify(report,null,2))
console.log(JSON.stringify({time:s.time,win:s.winner,stats:s.botStats}))
assert.ok(s.time>=60&&s.botStats.farm&&s.botStats.retreat)
if(limit>=4200)assert.ok(s.winner===0||s.winner===1,'Unfinished game at '+s.time)
