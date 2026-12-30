// Reproduce the same opening with both factions under AI control.
// Run with node qa/laning19.mjs [seconds] [lineups] [rules] [team sizes].
import {createGame,step} from '../public/sim.js'
import {HEROES} from '../public/data.js'
const seconds=Number(process.argv[2]||180),count=Number(process.argv[3]||3)
const modes=(process.argv[4]||'classic,fast').split(',')
const sizes=(process.argv[5]||'1,3,5').split(',').map(Number)
const summary=[]
for(const rules of modes)for(const size of sizes)for(let i=0;i<count;i++){
  const seed=103+i*83
  const slots=[0,1].flatMap(team=>Array.from({length:size},(_,j)=>{
    const roster=HEROES.filter(h=>h.team===team)
    return {team,id:team*5+j,bot:true,level:4,hero:roster[(i*11+j)%roster.length].id}
  }))
  const s=createGame({rules,size,slots,seed})
  const heroes=s.units.filter(h=>h.kind==='hero')
  const row={rules,size,seed,heroes:heroes.map(h=>h.code),farm:0,deaths:0,retreats:0,recalls:0,duel:0,chase:0,low:0,firstTarget:null}
  const status=new Map()
  for(let j=0;j<seconds*4 && s.winner===null;j++){
    step(s,.25)
    for(const h of heroes){
      if(h.hp<=0){status.delete(h.id);continue}
      const v=h.target&&s.units.find(u=>u.id===h.target && u.hp>0)
      if(v?.kind==='hero'){
        row.duel+=.25
        if(Math.hypot(v.x-h.x,v.y-h.y)>h.range)row.chase+=.25
        if(row.firstTarget===null)row.firstTarget=s.time
      }
      if(h.hp<h.maxHp*.4)row.low+=.25
      if(h.recall>0 && status.get(h.id)!=='recalling')row.recalls++
      status.set(h.id,h.recall>0?'recalling':'')
    }
  }
  row.farm=heroes.reduce((n,h)=>n+h.farm,0)
  row.deaths=heroes.reduce((n,h)=>n+h.deaths,0)
  row.retreats=s.botStats?.retreat||0
  row.time=s.time
  row.winner=s.winner
  row.tactics=s.botStats
  summary.push(row)
}
console.log(JSON.stringify(summary))
