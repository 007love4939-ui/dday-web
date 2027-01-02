import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,command,step} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {classicSkill} from '../public/classicSkill19.js'
import {skillMetrics} from '../public/skillMetrics.js'
import {playerEffects} from '../public/playerHud.js'
import {stun25} from '../public/status25.js'
import {botView,teamView} from '../public/vision22.js'
import {spellPlan} from '../public/classicSpells.js'
import {drawTimeFields41} from '../public/effects.js'

const y=-1952
function match(rank=1,rules='classic',fog=false){
  const s=createGame({rules,size:2,seed:41,fog,slots:[
    {id:0,team:0,hero:'H00D'},{id:1,team:0,hero:'Hpal'},
    {id:5,team:1,hero:'N023'},{id:6,team:1,hero:'Opgh'}
  ]})
  s.units=s.units.filter(u=>u.kind==='hero')
  for(const [i,u] of s.units.entries())Object.assign(u,{level:16,mode:'stop',hp:4000,maxHp:4000,mp:2000,maxMp:2000,
    x:[-100,-525,0,200][i],y,skillLevels:[0,0,0,rank],spawnUntil:0})
  return [s,...s.units]
}
const cast=(s,h,p={})=>command(s,h.slot,{type:'cast',index:3,...p})
const data=(s,h,r)=>classicSkill(s,HEROES.find(d=>d.id===h.code).skills[3],r)
for(const r of [1,2]){
  test('41 Garan rank '+r+' immediately stops both armies and buildings, exempting new units',()=>{
    const [s,g,ally,b,far]=match(r)
    far.x=5800
    Object.assign(b,{magicUntil:30,immuneUntil:30,bot:true})
    const tower={id:++s.uid,kind:'tower',team:1,hp:3000,maxHp:3000,x:20,y,range:500,damage:800,invulnerable:true}
    s.units.push(tower)
    const d=data(s,g,r)
    assert.equal(d.selfCast,true)
    assert.equal(d.range,0)
    assert.deepEqual(skillMetrics(d,g,r,s),[['Phạm vi','Toàn bản đồ'],['Dừng thời gian','20 s']])
    assert.equal(cast(s,g),undefined)
    assert.equal(g.mp,1750)
    assert.equal(g.cd[3],r===1?250:270)
    assert.equal(g.stun,0)
    for(const u of [ally,b,far,tower])assert.equal(u.stun,20)
    assert.match(cast(s,ally),/dừng thời gian/)
    assert.match(command(s,ally.slot,{type:'use',index:0}),/dừng thời gian/)
    assert.deepEqual(playerEffects(ally,0),[{label:'Dừng thời gian',seconds:20,bad:true}])
    const e=s.events.find(e=>e.stop41)
    assert.equal(e.target,g.id)
    const fx=spellPlan(e,s.units)[0]
    assert.deepEqual([fx.owner,fx.delay,fx.life],[g.id,.5,3])
    assert.equal(command(s,ally.slot,{type:'move',x:200,y}),undefined)
    const think=b.thinkAt
    step(s,15.05)
    assert.ok(s.units.some(u=>u.kind==='creep'&&!u.stopUntil41))
    step(s,4.9)
    assert.equal(ally.x,-525)
    assert.equal(ally.stun,.05)
    assert.equal(b.thinkAt,think)
    assert.ok(!tower.swings)
    step(s,.05)
    assert.equal(s.dayDelay41,20)
    assert.equal(s.sunHold41,undefined)
    assert.equal(ally.stun,0)
    assert.equal(b.stopUntil41,undefined)
    step(s,.5)
    assert.ok(ally.x>-525)
  })

  test('41 Sobe rank '+r+' delays, holds a fixed 425 radius and catches late entries',()=>{
    const [s,g,edge,b,ally]=match(r)
    const d=data(s,b,r),duration=5+2*r
    assert.deepEqual([d.radius,d.range,d.heroDuration,d.delay],[425,r===1?500:700,duration,.3])
    assert.match(cast(s,b,{x:d.range+1,y}),/Ngoài tầm/)
    assert.equal(cast(s,b,{x:g.x,y}),undefined)
    assert.deepEqual([b.mp,b.cd[3]],[1800,r===1?170:150])
    assert.ok(!g.stun&&!edge.stun&&!ally.stun)
    const far={kind:'creep',id:++s.uid,team:0,hp:600,maxHp:600,mode:'stop',x:326,y}
    s.units.push(far)
    step(s,.29)
    assert.ok(!g.stun)
    step(s,.01)
    assert.equal(b.stun,0)
    for(const u of [g,edge,ally])assert.equal(u.stun,duration)
    assert.ok(!far.stun)
    far.x=325
    b.x=1000
    step(s,.29)
    assert.ok(!far.stun)
    step(s,.01)
    assert.equal(far.stun,duration-.3)
    assert.equal(s.fields41[0].x,-100)
    step(s,duration-1)
    assert.equal(far.stun,.7)
    assert.ok(Math.abs(s.fields41[0].next-s.time-.1)<1e-6)
    step(s,.7)
    assert.ok(!g.stun&&!edge.stun&&!ally.stun&&!far.stun)
    assert.ok(!s.fields41)
    assert.equal(s.dayDelay41,undefined)
  })
}

test('41 Pauses overlap without waking enemies, survive JSON and leave other controls intact',()=>{
  const [s,g,ally,b,v]=match()
  assert.equal(cast(s,b,{x:0,y}),undefined)
  assert.equal(cast(s,g),undefined)
  stun25(s,v,'sleep',g,22)
  step(s,1)
  assert.equal(g.stun,6.3)
  assert.equal(b.stun,19)
  const copy=JSON.parse(JSON.stringify(s))
  step(s,6.3)
  step(copy,6.3)
  assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(copy)))
  assert.equal(g.stun,0)
  assert.equal(ally.stun,12.7)
  assert.equal(b.stun,12.7)
  step(s,12.7)
  assert.equal(v.stun,2)
  assert.equal(v.sleepUntil,22)
  assert.equal(v.stopUntil41,undefined)
})
test('41 Visibility hides unseen fields and caster identities while retaining visible ground cues',()=>{
  const [s,g,ally,b]=match(1,'classic',true)
  g.x=ally.x=-4200
  assert.equal(cast(s,b,{x:0,y}),undefined)
  for(const view of [teamView,botView]){
    assert.equal(view(s,0).fields41,undefined)
    assert.equal(view(s,1).fields41.length,1)
  }
  g.x=0
  step(s,.3)
  const view=teamView(s,0)
  assert.equal(view.fields41[0].caster,undefined)
  assert.equal(view.fields41[0].next,undefined)
  assert.equal(g.control25[0].id,0)
  const text=[]
  const ctx=new Proxy({fillText:t=>text.push(t)},{get:(o,k)=>o[k]??(()=>{})})
  drawTimeFields41(ctx,view,(x,y)=>({x,y}))
  assert.deepEqual(text,['7s'])
})
test('41 Paused attacks and portals resume with their remaining delays',()=>{
  const [s,g,a,b,v]=match()
  a.portalAt=2
  a.portalGoal={x:1300,y}
  v.mode='attack'
  v.target=g.id
  v.windup={target:g.id,releaseAt:.4,nextAt:1.1}
  cast(s,g)
  step(s,.5)
  assert.deepEqual(v.windup,{target:g.id,releaseAt:20.4,nextAt:21.1})
  assert.equal(a.portalAt,22)
  assert.equal(a.x,-525)
  assert.equal(v.swings,undefined)
  assert.equal(b.stun,19.5)
})
test('41 Other modes retain the original short local enemy stun and rank metadata',()=>{
  const [s,g,a,b,far]=match(1,'fast')
  far.x=2200
  assert.equal(cast(s,g,{x:0,y}),undefined)
  assert.equal(b.stun,1.18)
  assert.equal(a.stun,0)
  assert.equal(far.stun,0)
  assert.equal(s.sunHold41,undefined)
  assert.ok(!data(s,g,1).selfCast)
})
