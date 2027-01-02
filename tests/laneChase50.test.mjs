import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,migrateGame,step,command} from '../public/sim.js'
import {teamView} from '../public/vision22.js'
import {recorder,player} from '../public/replay24.js'
import {LANES} from '../public/world.js'

const clone=o=>JSON.parse(JSON.stringify(o))
const wave=createGame({rules:'classic',size:1,seed:2113,fog:true,slots:[
  {id:0,team:0,hero:'H002'},{id:5,team:1,hero:'Uear'}
]})
step(wave,61)

function duel(team=1,lane=1){
  const s=clone(wave)
  const creep=t=>s.units.find(u=>u.regular&&u.team===t&&u.lane===lane&&!u.leader)
  const c=creep(team),other=creep(1-team)
  const h=s.units.find(u=>u.kind==='hero'&&u.team!==team)
  const [x,y]=LANES[lane][lane===1?3:4]
  const sign=team?-1:1
  const waypoint=team?LANES[lane].length-(lane===1?3:4):(lane===1?4:5)
  Object.assign(c,{x,y,waypoint,scanAt:0,target:0,formation:0})
  delete c.route
  Object.assign(h,{x:x-sign*330,y,mode:'stop',target:0})
  Object.assign(other,{x:x+sign*40,y,mode:'stop',target:0})
  s.units=[h,c]
  return {s,c,h,other,x,y,sign}
}

test('Both sides abandon a retreating hero and resume all three lanes',()=>{
  for(const team of [0,1])for(const lane of [0,1,2]){
    const {s,c,h,x,y,sign}=duel(team,lane)
    const waypoint=c.waypoint
    let dropped=false,furthest=0
    for(let tick=0;tick<140;tick++){
      h.x=c.x-sign*335
      h.y=c.y
      step(s,.05)
      if(!tick)assert.equal(c.target,h.id)
      if(!c.target)dropped=true
      if(dropped)assert.equal(c.target,0,'no repeated pull while hero stays close')
      furthest=Math.max(furthest,(x-c.x)*sign)
    }
    assert.ok(furthest>480 && furthest<675,'pull distance '+furthest)
    assert.ok((c.x-x)*sign>80 && Math.abs(c.y-y)<250)
    assert.ok(c.waypoint>=waypoint)
  }
})

test('Slow pursuers stop after three seconds, can still strike, then let go',()=>{
  const {s,c,h,sign}=duel()
  c.speed=150
  for(let i=0;i<62;i++){
    h.x=c.x-sign*340
    step(s,.05)
    if(i===57)assert.equal(c.target,h.id)
  }
  assert.equal(c.target,0)
  assert.equal(c.dropHero50,h.id)
  h.x=c.x+sign*50
  const hp=h.hp
  step(s,1)
  assert.equal(c.target,h.id)
  assert.ok(h.hp<hp)
  h.x=c.x-sign*340
  step(s,.05)
  assert.equal(c.target,0)
  h.x=c.x+1300
  step(s,2)
  assert.equal(c.dropHero50,undefined)
  h.x=c.x-sign*330
  h.y=c.y
  step(s,.3)
  assert.equal(c.target,h.id)
})

test('Lateral drift past the lane edge returns a wave before the distance cap',()=>{
  const {s,c,h,x,y}=duel()
  s.fog=false
  Object.assign(c,{x:600,y:y+390})
  Object.assign(h,{x:600,y:y+675})
  step(s,.05)
  assert.equal(c.target,h.id)
  step(s,1)
  assert.equal(c.target,0)
  assert.ok(c.y<y+500)
  step(s,2)
  assert.ok(c.y<y+310)
})

test('A nearby visible troop can intercept a pursuit but cannot interrupt an attack',()=>{
  for(const melee of [false,true]){
    const {s,c,h,other}=duel()
    if(melee)h.x=c.x-70
    step(s,.05)
    assert.equal(c.target,h.id)
    other.x=c.x-25
    s.units.push(other)
    step(s,.35)
    assert.equal(c.target,melee?h.id:other.id)
    if(!melee)assert.equal(c.chase50,undefined)
  }
})

test('No targeting through cloak, and enemy pursuit state is private',()=>{
  const {s,c,h,other}=duel()
  step(s,.05)
  other.cloakUntil=s.time+4
  s.units.push(other)
  step(s,.35)
  assert.equal(c.target,h.id)
  assert.ok(c.chase50)
  const seen=teamView(s,h.team).units.find(u=>u.id===c.id)
  assert.ok(seen&&!('chase50' in seen))
  h.cloakUntil=s.time+3
  step(s,.05)
  assert.equal(c.target,0)
  assert.equal(c.chase50,undefined)
})

test('Bosses, owned troops and neutral invaders keep their previous targeting',()=>{
  for(const special of [{boss:true},{owner:999,summonedBy:999},{team:2,marchTeam:1,invasion:1}]){
    const {s,c,h}=duel()
    Object.assign(c,special)
    c.root=5
    step(s,3.4)
    assert.equal(c.target,h.id)
    assert.equal(c.chase50,undefined)
  }
})

test('Resume a legacy recording in pursuit, preserve the original ticks and seek twice',()=>{
  const {s,c,h}=duel()
  delete s.laneChase50
  c.root=9
  const old=recorder(s,h.slot)
  for(let i=0;i<70;i++){step(s,.05);old.tick()}
  assert.equal(c.target,h.id)
  const saved=clone(old.data)
  const before=clone(s)
  migrateGame(s)
  const resumed=recorder(s,h.slot,saved)
  for(let i=0;i<72;i++){step(s,.05);resumed.tick()}
  assert.equal(c.target,0)
  const replay=player(clone(resumed.capture()))
  assert.deepEqual(clone(replay.seek(69)),clone(player(clone(old.data)).seek(69)))
  assert.equal(replay.seek(70).laneChase50,true)
  assert.equal(before.units[1].target,h.id)
  assert.deepEqual(clone(replay.seek(142)),clone(s))
  replay.seek(0)
  assert.deepEqual(clone(replay.seek(142)),clone(s))
})
