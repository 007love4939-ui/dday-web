import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,command,migrateGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {classicKill} from '../public/classicEconomy19.js'
import {getEventStatus,applyClassicHandicap} from '../public/events19.js'
import {sourceScale36} from '../public/unitScale36.js'
import {inside50,sites50} from '../public/ritual50.js'
import {teamView} from '../public/vision22.js'
import {player,recorder} from '../public/replay24.js'

function match(time=1921.95){
  const slots=[0,1].map(team=>({id:team*5,team,hero:HEROES.find(u=>u.team===team).id,bot:false}))
  const s=createGame({rules:'classic',size:1,slots,seed:55,fog:false})
  assert.equal(s.ritual50,0)
  // Isolate the timer from earlier fights and income.
  Object.assign(s,{time,phase:9,special:11,nextWave:2100,nextRegular:2100,nextIncome:2100,tithe:true})
  return s
}
const giants=s=>s.units.filter(u=>u.giant50)
const byTeam=(s,team)=>s.units.find(u=>u.team===team&&u.kind==='hero')
test('V50 · 120s countdown, camera pause, both explosions and attacks along mid',()=>{
  const s=match(1799.9)
  step(s,.05)
  assert.equal(s.ritual50,0)
  step(s,.05)
  assert.match(getEventStatus(s),/2:00/)
  s.time=1919.9
  step(s,.05)
  assert.match(getEventStatus(s),/0:01/)
  step(s,.05)
  assert.equal(s.ritual50,2)
  assert.equal(giants(s).length,0)
  const towers=s.units.filter(u=>u.kind==='tower'&&inside50(u))
  assert.equal(towers.length,10)
  step(s,1.95)
  assert.ok(towers.every(u=>u.hp>0))
  step(s,.05)
  assert.equal(s.ritual50,3)
  assert.ok(towers.every(u=>u.hp===0))
  assert.equal(giants(s).length,2)
  assert.deepEqual(s.score,[0,0])
  for(const g of giants(s)){
    const guard=s.units.find(u=>u.commander&&u.team===g.team),p=sites50[g.team]
    assert.equal(g.mapCode,g.team?'Utic':'Huth')
    assert.equal(g.level,20)
    assert.equal(g.maxHp,9653)
    assert.equal(g.mode,'stop')
    assert.deepEqual([g.x,g.y],[p.x,p.y])
    assert.equal(sourceScale36(g),3*sourceScale36(guard))
    assert.equal(guard.level,25)
    assert.ok(guard.hp>0&&guard.detection36)
    assert.ok(!g.commander&&!g.detection36&&!g.invulnerable&&!g.magicUntil&&!g.items?.length)
  }
  step(s,9.95)
  assert.ok(giants(s).every(g=>g.mode==='stop'&&g.x===sites50[g.team].x))
  step(s,.05)
  assert.equal(s.ritual50,4)
  step(s,3)
  for(const g of giants(s))assert.ok(g.mode==='lane'&&g.lane===1&&Math.abs(g.x)<1800)
  step(s,6)
  assert.ok(giants(s).every(g=>g.hp<g.maxHp&&g.target===giants(s).find(v=>v!==g).id))
})
test('V50 · victims on the boundary, outside units and fog of war',()=>{
  const s=match(),h=byTeam(s,0),safe=byTeam(s,1)
  s.fog=true
  Object.assign(h,{x:-2752,y:-2624,mode:'stop',shield:1e5})
  Object.assign(safe,{x:3137,y:-2000,mode:'stop'})
  step(s,.05)
  assert.equal(h.hp,0)
  assert.ok(h.respawn>0)
  assert.ok(safe.hp>0)
  assert.equal(safe.kills,0)
  assert.deepEqual(s.score,[0,0])
  for(const team of [0,1]){
    const view=teamView(s,team)
    assert.equal(view.ritual50,3)
    assert.ok(view.events.some(e=>e.text?.includes('đã xuất hiện')))
    assert.equal(giants(view).length,1)
    assert.equal(giants(view)[0].team,team)
  }
})
test('V50 · creep wave leaders keep the native reward at both timers',()=>{
  const s=match(859.95)
  s.phase=1;s.special=9;s.nextWave=1100;s.tithe=false
  step(s,.05)
  const first=s.units.filter(u=>u.boss)
  assert.deepEqual(first.map(u=>u.name),['Cenarius','Magtheridon'])
  s.time=1099.95
  step(s,.05)
  const more=s.units.filter(u=>u.boss&&!first.includes(u))
  assert.equal(more.length,6)
  for(const g of first.concat(more)){
    const h=byTeam(s,1-g.team)
    const start=h.gold,wood=h.wood,points=h.classicPoints||0
    let xp=0
    Object.assign(h,{x:g.x,y:g.y})
    classicKill(s,g,h,h,[h],(s,u,n)=>xp+=n,()=>{})
    assert.ok(h.gold-start>=2008&&h.gold-start<=2024)
    assert.equal(h.wood-wood,1)
    assert.equal(h.classicPoints-points,5)
    assert.equal(xp,800)
  }
})
for(const team of [0,1])test('V50 · actual attack and one payout for '+(team?'Tichondrius':'Uther'),()=>{
  const s=match()
  step(s,.05)
  const g=giants(s).find(u=>u.team===team),h=byTeam(s,1-team)
  s.units=[h,g]
  Object.assign(h,{x:g.x-75,y:g.y,damage:999999,attackFactor:.25,range:650})
  const before=h.gold
  assert.equal(command(s,h.slot,{type:'attack',target:g.id}),undefined)
  step(s,3)
  assert.equal(g.hp,0)
  const paid=h.gold-before
  assert.ok(paid>=5008&&paid<=5024)
  assert.equal(h.wood,1)
  assert.equal(h.classicPoints,5)
  assert.equal(h.kills,0)
  assert.deepEqual(s.score,[0,0])
  assert.ok(h.level>1)
  assert.equal(s.events.filter(e=>e.kind==='gold'&&e.gold===paid).length,1)
  assert.ok(s.events.some(e=>e.text?.includes('+5 điểm')))
  assert.equal(giants(s).length,0)
  step(s,10)
  assert.equal(giants(s).length,0)
  assert.equal(h.gold-before,paid)
})
test('V50 · summoned attacker credits the owner and splits XP with nearby heroes only',()=>{
  const s=match()
  step(s,.05)
  const g=giants(s)[1],h=byTeam(s,0)
  Object.assign(h,{x:g.x,y:g.y})
  const a={...h,id:500,x:g.x+1200,slot:1},far={...a,id:501,x:g.x+1201,slot:2}
  const exp=[0,0,0],starting=h.gold
  const summon={kind:'creep',team:0,owner:h.id}
  const group=[h,a,far]
  classicKill(s,g,summon,h,group,(s,u,n)=>exp[u.slot]+=n,()=>{})
  assert.deepEqual(exp,[900,900,0])
  assert.equal(a.gold,starting)
  assert.ok(h.gold-starting>=5008&&h.gold-starting<=5024)
  assert.equal(h.classicPoints,5)
  assert.equal(h.wood,1)
  classicKill(s,{...g,team:2},h,h,[],()=>{},()=>{})
  assert.equal(h.classicPoints,5)
  s.fog=true
  assert.equal(teamView(s,1).roster.find(r=>r.slot===0).classicPoints,5)
})
test('V50 · loading and replay crossing the blast never duplicate units or retrofit past explosions',()=>{
  const s=match(1921.85)
  delete s.ritual50
  const before=recorder(s,0)
  step(s,.05);before.tick()
  const saved=before.capture()
  migrateGame(s)
  const recording=recorder(s,0,saved)
  for(let i=0;i<7;i++){step(s,.05);recording.tick()}
  const replay=player(recording.capture())
  assert.equal(replay.seek(0).ritual50,undefined)
  assert.equal(replay.seek(1).ritual50,0)
  assert.equal(giants(replay.seek(2)).length,0)
  const ids=s=>giants(s).map(g=>g.id)
  assert.deepEqual(ids(replay.seek(8)),ids(s))
  assert.equal(giants(replay.seek(0)).length,0)
  assert.deepEqual(ids(replay.seek(8)),ids(s))
  const copy=JSON.parse(JSON.stringify(s))
  migrateGame(copy);migrateGame(copy);step(copy,.1)
  assert.deepEqual(ids(copy),ids(s))
  const old=match(1923)
  delete old.ritual50
  migrateGame(old);step(old,.1)
  assert.equal(giants(old).length,0)
  assert.equal(old.units.filter(u=>inside50(u)&&u.hp>0).length,10)
})
test('V50 · army handicap scales only living field commanders, alternate modes remain separate',()=>{
  const s=match()
  step(s,.05)
  const g=giants(s)[0],other=giants(s)[1]
  s.flagCount[0]=1
  applyClassicHandicap(s,0)
  assert.equal(g.maxHp,11880)
  assert.equal(other.maxHp,9653)
  for(const rules of ['fast','mid','custom','training','random','survival','botbattle']){
    const state=createGame({rules,size:1})
    assert.equal(state.ritual50,undefined)
  }
})
