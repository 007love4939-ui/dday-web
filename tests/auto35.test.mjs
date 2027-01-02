import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,command,migrateGame} from '../public/sim.js'
import {atFountain} from '../public/fountains28.js'
import {walkable} from '../public/world.js'
import {recorder,player} from '../public/replay24.js'
import {teamView} from '../public/vision22.js'
const copy=s=>JSON.parse(JSON.stringify(s))
function trial(team=0,rules='custom',y=-1952){
 const slots=[{team:0,id:0,hero:'Hmkg'},{team:1,id:5,hero:'Uear'}]
 const s=createGame({seed:1,rules,size:3,slots,fog:true,settings:{level:10}})
 const hero=t=>s.units.find(u=>u.kind==='hero'&&u.team===t)
 const h=hero(team),enemy=hero(1-team)
 Object.assign(h,{x:0,y})
 Object.assign(enemy,{mode:'stop'})
 s.nextWave=s.nextRegular=300
 const order=(type,fields={})=>assert.equal(command(s,h.slot,{type,...fields}),undefined,type)
 return {s,h,enemy,order}
}
test('V35 · Both teams walk to a real fountain, ignore fights and hold their position even at full life',()=>{
 for(const team of [0,1])for(const y of [576,-1952,-4128]){
  const {s,h,enemy,order}=trial(team,'custom',y)
  h.hp=h.maxHp*.35
  Object.assign(enemy,{x:45,y,hpRegen:0})
  h.items=['ankh']
  order('auto')
  step(s,.15)
  assert.equal(h.target,enemy.id)
  assert.equal(h.lane,[576,-1952,-4128].indexOf(y))
  order('heal35')
  const health=enemy.hp
  for(let j=0;j<800&&!h.rest35;j++){
   const {x,y}=h
   step(s,.05)
   assert.ok(walkable(h.x,h.y))
   assert.ok(Math.hypot(h.x-x,h.y-y)<=h.speed*.05+.001)
   assert.equal(h.portalAt,undefined)
   assert.equal(h.target,0)
   assert.ok(!h.windup)
   assert.ok(enemy.hp>=health)
  }
  assert.equal(h.heal35,'manual')
  assert.ok(atFountain(s,h))
  assert.equal(h.rest35,true)
  assert.ok(enemy.hp>=health)
  assert.deepEqual(h.items,['ankh'])
  const {x,y:py}=h
  step(s,36)
  assert.equal(h.hp,h.maxHp)
  assert.deepEqual([h.x,h.y,h.mode,h.auto],[x,py,'stop',false])
  order('heal35')
  assert.ok(!h.heal35)
 }
})
test('V35 · Configured health retreat remembers the lane and does not resume before 95%',()=>{
 for(const team of [0,1])for(const [lane,y] of [[0,576],[1,-1952],[2,-4128]]){
  const {s,h,order}=trial(team,'custom',y)
  order('auto')
  h.hp=h.maxHp*.28
  step(s,.2)
  assert.ok(h.auto)
  order('retreat35',{limit:30})
  h.hp=h.maxHp*.30
  step(s,.05)
  assert.equal(h.heal35,undefined)
  h.hp=h.maxHp*.29
  step(s,.05)
  assert.equal(h.heal35,'return')
  for(let i=0;i<820&&!h.rest35;i++)step(s,.05)
  assert.ok(atFountain(s,h))
  assert.equal(h.lane35,lane)
  h.hp=h.maxHp*.949
  s.nextIncome=Math.ceil(s.time)+1
  step(s,.1)
  assert.ok(!h.auto)
  h.hp=h.maxHp*.95
  step(s,.1)
  assert.ok(h.auto)
  assert.equal(h.lane,lane)
  assert.equal(h.heal35,undefined)
  step(s,18)
  assert.ok(Math.abs(h.y-y)<600,'came back on the same lane '+[team,lane,h.x,h.y])
 }
})
test('V35 · Attack-move fights, waits for allied creeps and keeps advancing after a kill',()=>{
 const {s,h,enemy,order}=trial()
 Object.assign(enemy,{x:420,y:h.y,hp:1})
 order('auto')
 step(s,3.5)
 assert.equal(enemy.hp,0)
 assert.ok(h.x>450)
 const tower=s.units.find(v=>v.kind==='tower'&&v.team===1&&v.lane===1)
 step(s,5)
 assert.ok(h.wait35)
 assert.ok(Math.hypot(h.x-tower.x,h.y-tower.y)>tower.range)
 const start=h.x
 const c={kind:'creep',code:'foot',id:++s.uid,team:0,x:tower.x-60,y:tower.y,hp:30000,maxHp:30000,mode:'stop',armor:0,lane:1}
 s.units.push(c)
 step(s,4)
 assert.ok(h.x>start)
 assert.ok(tower.hp<tower.maxHp)
})
test('V35 · Use a spell without cancelling auto, then override it via manual motion, attack, or stop',()=>{
 const {s,h,enemy,order}=trial()
 Object.assign(enemy,{x:140,y:h.y})
 order('upgrade',{index:0})
 order('auto')
 step(s,.1)
 order('cast',{index:0,target:enemy.id})
 assert.ok(h.auto)
 order('move',{x:-500,y:-1952})
 assert.ok(!h.auto)
 order('heal35')
 order('attack',{target:enemy.id})
 assert.ok(!h.heal35)
 order('auto')
 order('auto')
 assert.ok(!h.auto)
 order('heal35')
 order('stop')
 assert.ok(!h.heal35)
 assert.equal(h.mode,'stop')
 order('retreat35',{limit:45})
 h.hp=h.maxHp*.2
 order('auto')
 step(s,.05)
 order('move',{x:180,y:-1952})
 step(s,.1)
 assert.ok(!h.heal35&&!h.auto)
 assert.equal(h.limit35,45)
})
test('V35 · Hidden opponents cannot attract auto, settings remain private, invalid orders leave state unchanged',()=>{
 const {s,h,enemy,order}=trial()
 enemy.x=60;enemy.y=h.y;enemy.cloakUntil=5
 order('retreat35',{limit:30})
 order('auto')
 step(s,.3)
 assert.equal(h.target,0)
 assert.equal(teamView(s,1).units.find(v=>v.id===h.id)?.limit35,undefined)
 const before=copy(s)
 for(const limit of [-1,5,12.5,90,null,'30',true,NaN])assert.ok(command(s,0,{type:'retreat35',limit}))
 assert.deepEqual(copy(s),before)
 const t=trial(0,'training')
 assert.ok(command(t.s,0,{type:'heal35'}))
 assert.ok(command(t.s,0,{type:'retreat35',limit:30}))
})
test('V35 · Replay, saved automatic return and older auto migration',()=>{
 const {s,h}=trial(0,'classic')
 h.hp=h.maxHp*.2
 const rec=recorder(s,h.slot)
 for(const a of [{type:'retreat35',limit:40},{type:'auto'}]){
   assert.equal(command(s,0,a),undefined)
   rec.accepted(a)
 }
 for(let i=0;i<90;i++){step(s,.05);rec.tick()}
 const resumed=copy(s)
 for(let i=0;i<660;i++){step(s,.05);step(resumed,.05);rec.tick()}
 assert.deepEqual(copy(resumed),copy(s))
 assert.deepEqual(copy(player(copy(rec.capture())).seek(750)),copy(s))
 const old=trial()
 delete old.s.autoVersion35
 old.h.auto=true
 migrateGame(old.s)
 step(old.s,.1)
 assert.equal(old.h.mode,'lane')
})
test('V35 · Orders appended to an older recording use the new walk and attack behavior',()=>{
 const {s,h}=trial()
 delete s.autoVersion35
 const old=recorder(s,h.slot)
 const legacy={type:'auto'}
 command(s,h.slot,legacy)
 old.accepted(legacy)
 const saved=copy(old.data)
 s.autoVersion35=true
 const resumed=recorder(s,h.slot,saved)
 for(const a of [{type:'heal35'},{type:'auto'},{type:'retreat35',limit:40}]){
   assert.equal(command(s,h.slot,a),undefined)
   resumed.accepted(a)
 }
 for(let i=0;i<10;i++){step(s,.05);resumed.tick()}
 const replay=player(copy(resumed.capture()))
 assert.deepEqual(copy(replay.seek(10)),copy(s))
 replay.seek(0)
 assert.deepEqual(copy(replay.seek(10)),copy(s))
})
