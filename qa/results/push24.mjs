import { createGame,step } from '../public/sim.js'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const [size=3,seed=103,limit=5400]=process.argv.slice(2).map(Number)
const slots=[0,1].flatMap(team=>Array.from({length:size},(_,i)=>({id:team*5+i,team,bot:true,level:4})))
const s=createGame({rules:'classic',size,slots,seed,fog:true})
const record=[]
const heroes=s.units.filter(u=>u.kind==='hero'),bases=s.units.filter(u=>u.kind==='base')
const track=()=>{
  const row={time:s.time,winner:s.winner,wave:s.wave,score:[...s.score],bases:bases.map(u=>[u.hp,u.maxHp]),
    towers:[0,1].map(t=>s.units.filter(u=>u.kind==='tower'&&u.hp>0&&u.team===t&&!u.spawner).length),
    flags:[...s.flagCount],buys:s.botStats?.classicBuy||0,transfers:s.botStats?.transfer||0,
    heroes:heroes.map(h=>({code:h.code,level:h.level,kills:h.kills,farm:h.farm,items:h.items.length,gold:h.gold,wood:h.wood,tactic:h.tactic,tomes:{...h.tomes},x:Math.round(h.x),y:Math.round(h.y)}))}
  record.push(row)
  console.log(s.time,row.score.join('–'),row.bases.map(b=>b.join('/')).join(' '),row.towers.join(' '),'flags',row.flags.join('/'),'orders',row.buys,row.transfers,row.heroes.map(h=>[h.level,h.gold,h.tactic].join('/')).join(' '))
}
track()
while(s.winner===null&&s.time<limit){
  step(s,5)
  if(s.time%300===0||s.winner!==null){
    const forts=s.units.filter(t=>t.team===1 && t.kind==='tower' && t.hp>0 && !t.spawner && !t.invulnerable)
    const details=forts.filter(t=>Math.hypot(t.x-bases[1].x,t.y-bases[1].y)<925 && !t.approach && t.damage>0)
    console.log('check',s.time,JSON.stringify(s.aiTeams[0].jobs),forts.length,details.map(t=>t.code),heroes.map(h=>Math.round(h.x)))
    if(s.time>=2400&&s.time<=3600)writeFileSync('qa/results/temp-'+s.time+'.txt',JSON.stringify(s))
  }
  for(const u of s.units){
    assert.ok(Number.isFinite(u.hp+u.damage+u.x+u.y+u.armor),u.code+' at '+s.time)
    assert.ok(u.hp>=0 && u.hp<=u.maxHp,u.code+' '+u.hp+'/'+u.maxHp+' at '+s.time)
  }
  if(s.winner!==null||s.time%300===0||s.time===limit)track()
}
console.log('winner',s.winner,'at',s.time)
writeFileSync(new URL('./results/push24-'+size+'v'+size+'-'+seed+'.json',import.meta.url),JSON.stringify(record,null,2)+'\n')
