import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combat } from '../public/heroData19.js'
import { timing } from '../public/attackTiming19.js'
import { unitRows } from '../public/classicUnits19.js'
import { createGame, command, step, migrateGame } from '../public/sim.js'
import {
  classicAttack, classicHitDelay, classicProjectiles, classicReach, cancelAttack, turnClassic
} from '../public/classicAttack19.js'

function duel(code='Hpal', distance=130) {
  const h = {id:1, kind:'hero', code, hp:600, team:0, x:0, y:0, facing:0, damage:34,
    range:combat[code].range, attackFactor:1, attackAt:0, mode:'attack', target:2, anim:'stand'}
  const v = {id:2, kind:'hero', code:'Udre', hp:800, team:1, x:distance, y:0}
  return {time:0, winner:null, units:[h,v], events:[]}
}
function roll(s,h) {
  h.swings=(h.swings||0)+1
  return h.damage
}
function impact(s,h,v,amount) {
  s.events.push({kind:'impact',t:s.time,source:h.id,target:v.id,amount})
  v.hp-=amount
}
function emit(s,kind,v,text,h,details) {
  s.events.push({kind,t:s.time,...details})
}
function attack(s,dt=.05) {
  const [h,v] = s.units
  classicAttack(s,h,v,dt,combat[h.code].cooldown*h.attackFactor,roll,impact,emit)
}
function advance(s,n) {
  for (let i=0;i<n;i++) {
    s.time=Math.round((s.time+.05)*100)/100
    classicProjectiles(s,.05,new Map(s.units.map(u=>[u.id,u])),impact)
  }
}

test('all 78 hero weapons have matching base periods and finite timing data',()=>{
  assert.equal(Object.keys(combat).length,78)
  for (const [id,hero] of Object.entries(combat)) {
    assert.ok(timing[id].every(n=>Number.isFinite(n) && n>=0),id)
    assert.equal(timing[id][6],hero.cooldown,id)
    assert.ok(timing[id][0]>0 && timing[id][0]<hero.cooldown,id)
  }
  // Both descend from Hvwd. H00H overrides the damage point in war3map.w3u.
  assert.equal(timing.Hvwd[0],.7)
  assert.equal(timing.H00H[0],.3)
  assert.equal(timing.H014[2],.55)
  assert.equal(timing.E005[5],1000)
  for (const [id,row] of Object.entries(unitRows)) {
    if (row[8]>0) assert.equal(timing[id][6],row[8],id)
  }
})

test('classic facing takes the short arc and permits movement inside the propulsion window',()=>{
  const h=duel().units[0]
  const target={x:-1,y:0}
  assert.equal(turnClassic(h,target,.05),false)
  assert.equal(h.facing,1)
  assert.equal(turnClassic(h,target,.05),false)
  assert.equal(turnClassic(h,target,.05),true)
  h.facing=Math.PI-.01
  assert.equal(turnClassic(h,{x:-1,y:-.01},.05),true)
  assert.ok(h.facing<-3)
  h.code='hgtw'
  assert.equal(turnClassic(h,{x:1,y:0},.05),true)
})

test('same target continues one swing and movement can cancel before damage at no cost',()=>{
  const s=duel(), [h,v]=s.units
  attack(s)
  assert.equal(h.windup.releaseAt,.433)
  advance(s,8)
  attack(s)
  assert.equal(h.windup.releaseAt,.433)
  assert.equal(v.hp,800)
  cancelAttack(h)
  assert.equal(h.anim,'stand')
  assert.equal(h.attackAt,0)
  assert.equal(h.swings,undefined)
  attack(s)
  assert.equal(h.windup.releaseAt,.833)
  advance(s,9)
  attack(s)
  cancelAttack(h)
  assert.equal(h.swings,1)
  assert.equal(v.hp,766)
  assert.equal(h.attackAt,2.5)
  assert.equal(h.windup,undefined)
  attack(s)
  assert.equal(h.windup,undefined)
})

test('stun, death, portal channel, casting, invalid target or changing targets prevents stale damage',()=>{
  for (const [ally,enemy] of [[{stun:.2},{}],[{hp:0},{}],[{portalAt:3},{}],[{castAt:1},{}],
      [{},{team:0}],[{},{hp:0}],[{},{invulnerable:true}],[{},{id:3}]]) {
    const s=duel(), [h,v]=s.units
    attack(s)
    advance(s,9)
    Object.assign(h,ally)
    Object.assign(v,enemy)
    attack(s)
    assert.equal(s.events.length,0)
    assert.equal(h.windup?.target,enemy.id===3 ? 3 : undefined)
  }
})

test('range buffer applies only to a committed target and never starts the next attack',()=>{
  const s=duel(), [h,v]=s.units
  assert.equal(classicReach(h,v),150)
  attack(s)
  assert.equal(classicReach(h,v),400)
  v.x=390
  advance(s,9)
  attack(s)
  assert.equal(v.hp,766)
  assert.equal(classicReach(h,v),150)
  advance(s,40)
  attack(s)
  assert.equal(h.windup,undefined)
  v.x=130
  attack(s)
  v.x=401
  advance(s,9)
  attack(s)
  assert.equal(h.windup,undefined)
  assert.equal(v.hp,766)
})

test('instant rifle still has an attack point scaled by haste but no flight time',()=>{
  const s=duel('Hart',440), [h,v]=s.units
  h.attackFactor=.5
  assert.equal(classicHitDelay(s,h,v),.2165)
  attack(s)
  advance(s,4)
  attack(s)
  assert.equal(v.hp,800)
  advance(s,1)
  attack(s)
  assert.equal(v.hp,766)
  assert.equal(h.attackAt,1.05)
  assert.equal(s.projectiles,undefined)
})

test('a ranged weapon rolls on release, then deals snapshotted damage only on impact',()=>{
  const s=duel('Hamg',450), [h,v]=s.units
  assert.equal(classicHitDelay(s,h,v),1.05)
  attack(s)
  advance(s,11)
  attack(s)
  assert.equal(v.hp,800)
  assert.equal(s.events[0].kind,'shot')
  assert.equal(s.events[0].flight,.5)
  assert.equal(h.swings,1)
  assert.equal(s.projectiles.length,1)
  h.damage=999
  h.hp=0
  cancelAttack(h)
  advance(s,9)
  assert.equal(v.hp,800)
  advance(s,1)
  assert.equal(v.hp,766)
  assert.equal(s.events[1].t,1.05)
  assert.equal(s.projectiles.length,0)
})

test('launched shots track a moving target, drop dead targets and survive shooter cleanup',()=>{
  const s=duel('Hamg',450), [h,v]=s.units
  h.kind='creep'
  h.owner=11
  attack(s)
  advance(s,11)
  attack(s)
  v.x+=90
  s.units.shift()
  advance(s,10)
  assert.equal(v.hp,800)
  const dead=structuredClone(s)
  dead.units[0].hp=0
  advance(dead,3)
  assert.equal(dead.events.length,1)
  assert.equal(dead.projectiles.length,0)
  advance(s,2)
  assert.equal(v.hp,766)
  assert.equal(s.events[1].source,h.id)
})

test('JSON save during preparation or missile flight gives identical continuation',()=>{
  const s=duel('Hamg',480)
  attack(s)
  advance(s,5)
  const reloaded=JSON.parse(JSON.stringify(s))
  for (const game of [s,reloaded]) {
    advance(game,6)
    attack(game)
    advance(game,5)
  }
  const flying=JSON.parse(JSON.stringify(reloaded))
  for (const game of [s,reloaded,flying]) advance(game,8)
  assert.deepEqual(reloaded,s)
  assert.deepEqual(flying,s)
  assert.equal(flying.units[1].hp,766)
})

function arena(rules='classic') {
  const game=createGame({rules,slots:[
    {id:0,team:0,hero:'Hamg'}, {id:5,team:1,hero:'Udre'}
  ]})
  game.units=game.units.filter(h=>h.kind==='hero')
  const [h,v]=game.units
  Object.assign(h,{x:0,y:-1952,facing:0})
  Object.assign(v,{x:450,y:-1952})
  assert.equal(command(game,5,{type:'stop'}),undefined)
  assert.equal(command(game,0,{type:'attack',target:v.id}),undefined)
  return game
}

test('Classic integration preserves held attack, supports cancelling and restores missiles',()=>{
  const game=arena(), [h,v]=game.units
  step(game,.1)
  assert.equal(h.windup.target,v.id)
  assert.equal(command(game,0,{type:'move',x:-300,y:-1952}),undefined)
  assert.equal(h.windup,undefined)
  for (let i=0;i<5;i++) {
    assert.equal(command(game,0,{type:'attack',target:v.id}),undefined)
    step(game,.1)
  }
  assert.equal(h.swings,1)
  assert.equal(game.projectiles.length,1)
  assert.equal(v.hp,v.maxHp)
  assert.equal(command(game,0,{type:'stop'}),undefined)
  const reloaded=migrateGame(JSON.parse(JSON.stringify(game)))
  for (const state of [game,reloaded]) step(state,.5)
  assert.ok(v.hp<v.maxHp)
  assert.equal(game.projectiles.length,0)
  assert.equal(h.swings,1)
  assert.deepEqual(JSON.parse(JSON.stringify(game)),JSON.parse(JSON.stringify(reloaded)))
})

test('Classic integration applies the same attack slow to windup and recovery',()=>{
  const game=arena(), [h,v]=game.units
  h.slow=10
  h.attackSlow=.5
  const contact=classicHitDelay(game,h,v)
  step(game,.05)
  assert.ok(Math.abs(h.windup.releaseAt-game.time+.5-contact)<1e-6)
  assert.ok(Math.abs(h.windup.nextAt-game.time-2*combat.Hamg.cooldown*h.attackFactor)<1e-6)
})

test('Fast keeps its immediate ranged damage without scheduling a Classic shot',()=>{
  const game=arena('fast'), [h,v]=game.units
  step(game,.05)
  assert.ok(v.hp<v.maxHp)
  assert.equal(h.windup,undefined)
  assert.equal(game.projectiles,undefined)
})
