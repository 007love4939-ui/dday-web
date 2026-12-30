import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame, step, command} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {getEventStatus} from '../public/events19.js'
import {codes} from '../public/assets/models/index.js'

const battle=(rules='classic',size=1,settings={})=>createGame({rules,size,settings,seed:666,slots:[0,1].flatMap(team=>HEROES.filter(h=>h.team===team).slice(0,size).map(({id:hero},i)=>({id:team*5+i,team,hero,bot:false,level:1})))})
// Skip movement between spawns to isolate the scripted timers from a normal match
// that can end with a destroyed base before late-game events are triggered.
function advanceTo(s,t) {
  s.time=t-.05
  const existing=new Set(s.units.map(u=>u.id))
  step(s,.05)
  assert.equal(s.time,t)
  assert.equal(s.winner,null)
  const spawned=s.units.filter(u=>!existing.has(u.id))
  for(const u of spawned) {
    assert.ok(codes.has(u.code),'Missing model '+u.code)
    for(const k of ['x','y','hp','damage'])assert.ok(Number.isFinite(u[k]),u.code+' '+k)
  }
  return spawned
}
function walkTimers(s,until,check) {
  for(let t=Math.floor(s.time)+1;t<=until;t++){
    const spawned=advanceTo(s,t)
    check?.(t,spawned)
    s.units=s.units.filter(u=>u.kind!=='creep'||u.judge||u.vendor)
  }
}
test('Classic timeline includes both batteries, commanders, neutral attacks and late waves',()=>{
  const s=battle()
  assert.equal(s.spawners.length,4)
  const protectedCamp=s.units.find(u=>u.spawner&&u.team===1)
  assert.ok(protectedCamp.invulnerable)
  assert.ok(command(s,0,{type:'attack',target:protectedCamp.id}))
  const pair=new Map([
    [15,['nrel','ntrv']],[70,['ntks','nane']],[120,['nplg','nnws']],
    [200,['u00H','u00I']],[350,['ntrd','n018']],[400,['u00H','u00I']],
    [500,['ngrd','nrwm']],[700,['nowe','nsln']],[860,['Ecen','Nmag']],
    [900,['nmgd','nbdo']],[1100,['Ecen','Nmag']],[1300,['n01Z','n020']],
    [1755,['ndrz','ndrk']],[2300,['nsgb','njgb','n00I','n001']],
    [2500,['nano','nsbm','n00I','n001']],[2700,['e00L','u00J']],[3000,['n02M','u00G']]
  ])
  walkTimers(s,3000,(t,spawned)=>{
    for(const code of pair.get(t)||[]) assert.ok(spawned.some(u=>u.code===code),t+' '+code)
    if(t===1515||t===1815) {
      assert.equal(spawned.filter(u=>u.team===2).length,t===1515?30:18)
      assert.ok(new Set(spawned.map(u=>u.marchTeam)).size===2)
    }
    if(t===1805)assert.ok(s.tithe)
    if(t===2177) {
      const judge=spawned.find(u=>u.judge)
      assert.equal(s.judgeId,judge.id)
      assert.equal(judge.maxHp,40000)
      assert.equal(judge.team,2)
      assert.match(getEventStatus(s),/Judge/)
    }
    if(t===2354)assert.ok(protectedCamp.invulnerable)
    if(t===2355){
      assert.equal(s.bounty,2)
      assert.equal(protectedCamp.invulnerable,false)
      assert.equal(command(s,0,{type:'attack',target:protectedCamp.id}),undefined)
      protectedCamp.hp=0
    }
    if(t>2355)assert.ok(!spawned.some(u=>u.regular&&u.team===1&&u.lane===protectedCamp.lane))
    if(t===2600)assert.ok(s.skyTear)
  })
  assert.equal(s.special,15)
  assert.equal(s.phase,14)
  assert.ok(!s.skyTear)
  assert.equal(s.judgeId,0)
})
test('Seven-stage regular cycle includes a three-second delay and a gap on stage seven',()=>{
  const s=battle()
  const regular=[]
  walkTimers(s,200,(t,spawned)=>{
    if(spawned.some(u=>u.regular))regular.push(t)
  })
  assert.deepEqual(regular,[60,80,100,120,123,140,160,200])
})
test('Survival is asymmetric, scales without a victory timeout, supports replay and pays for cleared waves',()=>{
  const s=battle('survival',2)
  assert.deepEqual(s.units.map(u=>u.team).filter(t=>t!==0),[])
  const heroes=s.units.filter(u=>u.kind==='hero')
  assert.equal(heroes.length,2)
  const first=advanceTo(s,5)
  assert.equal(first.length,3)
  assert.ok(first.every(u=>u.team===1&&u.survivalWave===1))
  const before=heroes.map(h=>h.gold)
  for(const u of first) {
    u.hp=1
    const tower=s.units.find(t=>t.kind==='tower')
    u.x=tower.x+10
    u.y=tower.y
    u.speed=0
  }
  step(s,10)
  assert.equal(s.survival.cleared,1)
  assert.ok(heroes.every((h,i)=>h.gold>=before[i]+120))
  while(s.wave<20) {
    const units=advanceTo(s,s.nextWave)
    assert.equal(units.filter(u=>u.boss).length,s.wave%5?0:1)
    assert.equal(units.filter(u=>u.judge).length,s.wave%15?0:1)
    s.units=s.units.filter(u=>u.kind!=='creep')
  }
  const resumed=JSON.parse(JSON.stringify(s))
  step(s,26)
  step(resumed,26)
  assert.equal(JSON.stringify(resumed),JSON.stringify(s))
})
test('Rapid timing is compressed, custom intervals are respected and training has no waves',()=>{
  const fast=battle('fast'), training=battle('training')
  const custom=battle('custom',1,{waveInterval:7})
  step(fast,4)
  assert.equal(fast.wave,1)
  step(training,65)
  assert.equal(training.wave,0)
  step(custom,7)
  assert.equal(custom.wave,1)
  assert.equal(custom.nextWave,14)
})
