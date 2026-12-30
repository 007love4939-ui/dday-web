import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, step } from '../public/sim.js'
import { think } from '../public/bot.js'
import { BASES } from '../public/world.js'
import { classicHitDelay } from '../public/classicAttack19.js'

function battle(codes=['Hmkg'],rules='classic'){
  const slots=codes.map((hero,id)=>({id,team:0,hero,bot:true,level:4}))
  const s=createGame({slots,rules,size:codes.length,seed:153})
  const heroes=s.units.filter(u=>u.kind==='hero')
  s.units=heroes.slice()
  s.time=100
  for(const h of heroes)Object.assign(h,{x:0,y:-1952,level:2,aiShopAt:999,mp:600,maxMp:600,
    skillLevels:[0,0,0,0],points:0,hp:1000,maxHp:1000,damage:60,range:155})
  return [s,...heroes]
}
function unit(s,x=100,extra={}){
  const v={id:++s.uid,team:1,code:'ugho',kind:'creep',x,y:-1952,hp:90,maxHp:500,
    range:155,damage:35,attackAt:0,castAt:0,level:1,lane:1,mode:'guard',armor:0,...extra}
  s.units.push(v)
  return v
}
function decide(s,h){
  const actions=[]
  think(s,h,a=>{actions.push(a)},lane=>{actions.push({type:'lane',lane})})
  return actions
}
const attack=a=>a.type==='attack'
const cast=a=>a.type==='cast'

test('Classic waits one short interval for the allied hit and then finishes the creep',()=>{
  for(const mode of ['classic','fast']){
    const [s,h]=battle(['Hmkg'],mode)
    const v=unit(s)
    const ally=unit(s,80,{team:0,code:'hfoo',target:v.id})
    ally.windup={target:v.id,releaseAt:s.time+classicHitDelay(s,h,v)+.35}
    const actions=decide(s,h)
    if(mode==='classic'){
      assert.equal(h.tactic,'lastHit')
      assert.ok(actions.some(a=>a.type==='stop'))
      s.time+=.4
      assert.equal(decide(s,h).find(attack)?.target,v.id)
    }else assert.equal(actions.find(attack)?.target,v.id)
  }
})

test('Arrows already in flight count toward the next hit and spare the mana cost',()=>{
  const [s,h]=battle()
  h.skillLevels=[1,1,0,0]
  const v=unit(s)
  const eta=classicHitDelay(s,h,v)
  s.projectiles=[{target:v.id,x:v.x+1000*(eta+.3),y:v.y,speed:1000,amount:35}]
  assert.equal(decide(s,h).find(attack),undefined)
  assert.equal(h.tactic,'lastHit')
  s.projectiles[0].x=v.x+10
  const actions=decide(s,h)
  assert.equal(actions.find(attack)?.target,v.id)
  assert.equal(actions.find(cast),undefined)
})

test('Support leaves a last hit to a carry already targeting it and takes another creep',()=>{
  const [s,h,carry]=battle(['H00S','Emoo'])
  const creep=unit(s,90,{hp:18})
  const other=unit(s,130,{hp:160})
  carry.mode='attack'
  carry.target=creep.id
  const actions=decide(s,h)
  assert.equal(s.aiTeams[0].carry,carry.id)
  assert.equal(actions.find(attack)?.target,other.id)
  carry.attackAt=s.time+1
  assert.equal(decide(s,h).find(attack)?.target,creep.id)
})

test('Shopping trips are staggered, avoid fights and respect human orders',()=>{
  const [s,h,ally]=battle(['Hmkg','Hamg'])
  h.gold=ally.gold=2500
  const returning=a=>a.type==='move' && Math.abs(a.x-BASES[0][0])<1 && Math.abs(a.y-BASES[0][1])<1
  assert.ok(decide(s,h).some(returning))
  s.time+=.5
  assert.ok(decide(s,h).some(returning))
  ally.items=['stwp']
  const usesScroll=a=>a.type==='use' && a.item==='stwp'
  assert.ok(!decide(s,ally).some(usesScroll))
  s.time+=20
  s.orders[0]={order:'push',slot:h.slot,until:s.time+5}
  assert.ok(!decide(s,ally).some(usesScroll))
  s.time+=6
  const v=unit(s,560)
  assert.ok(!decide(s,ally).some(usesScroll))
  v.hp=0
  assert.ok(decide(s,ally).some(usesScroll))
})

test('A bot buys a scroll at base, pays for it and channels when injured away from combat',()=>{
  const [s,h]=battle()
  s.nextWave=999
  s.nextIncome=999
  Object.assign(h,{x:BASES[0][0],y:BASES[0][1],aiShopAt:0,thinkAt:0,items:['hslv'],gold:400,wood:0})
  step(s,.05)
  assert.deepEqual(h.items,['hslv','stwp'])
  assert.equal(h.gold,0)
  Object.assign(h,{x:0,y:-1952,hp:130,thinkAt:0,aiShopAt:999})
  step(s,.05)
  assert.ok(h.portalAt>s.time)
  assert.deepEqual(h.items,['hslv'])
  step(s,.95)
  assert.equal(h.x,0)
  step(s,.05)
  assert.ok(Math.abs(h.x-BASES[0][0])<650)
  assert.equal(h.hp,130)
})

test('Only permanent bots donate surplus through the shop command, with a transfer cooldown',()=>{
  const [s,h,carry]=battle(['H00S','Emoo'])
  Object.assign(h,{items:['I02J','I028'],gold:1200,wood:13,aiShopAt:0})
  Object.assign(carry,{x:BASES[0][0]+300,y:BASES[0][1],gold:580,wood:3})
  const gift=decide(s,h).find(a=>a.op==='transfer')
  assert.deepEqual(gift,{type:'classicShop',op:'transfer',target:carry.slot,gold:220,wood:2})
  s.time+=3
  assert.ok(!decide(s,h).some(a=>a.op==='transfer'))
  s.time+=120
  h.temporaryBot=true
  assert.ok(!decide(s,h).some(a=>a.op==='transfer'))
})

test('Classic bots prioritize an army flag at the late shop and avoid unrevealed opponents',()=>{
  const [s,h]=battle()
  s.time=1830
  Object.assign(h,{x:BASES[0][0]+300,y:BASES[0][1],items:['I02J','I028'],gold:1100,wood:21,aiShopAt:0})
  const v=unit(s,h.x+80,{kind:'hero',code:'Uear',cloakUntil:1835,hp:15})
  const actions=decide(s,h)
  assert.ok(actions.some(a=>a.type==='classicShop' && a.item==='flag'))
  assert.ok(!actions.some(a=>a.target===v.id))
})

test('Long respawn encourages early retreat from concentrated damage, including after level six',()=>{
  const [s,h]=battle()
  h.level=9
  h.hp=500
  for(const x of [90,130,150])unit(s,x,{damage:125,target:h.id})
  const actions=decide(s,h)
  assert.equal(h.tactic,'retreat')
  assert.ok(actions.some(a=>a.type==='move' && a.x<h.x))
})

test('Two bots join a pressured lane but one always answers a castle threat first',()=>{
  const [s,h,ally]=battle(['Hmkg','Hamg'])
  s.time=600
  h.level=ally.level=8
  const tower=unit(s,2400,{kind:'tower',range:700,hp:1300,maxHp:1600,lane:0,y:150})
  for(const x of [2070,2120])unit(s,x,{team:0,lane:0,y:150})
  decide(s,h)
  assert.equal(s.aiTeams[0].jobs[h.id]?.to,tower.id)
  assert.equal(s.aiTeams[0].jobs[ally.id]?.type,'push')
  s.time+=2
  unit(s,BASES[0][0]+100,{y:BASES[0][1]})
  decide(s,h)
  assert.ok(Object.values(s.aiTeams[0].jobs).some(j=>j.type==='defend'))
})

test('Judge calls for backup, then becomes a coordinated target. Solo bots avoid a fresh Judge',()=>{
  const [s,h,ally]=battle(['Hmkg','Hamg'])
  h.level=ally.level=16
  s.time=2180
  ally.x=-3000
  const judge=unit(s,200,{judge:true,boss:true,code:'N010',team:2,hp:40000,maxHp:40000})
  s.judgeId=judge.id
  assert.ok(decide(s,h).some(a=>a.type==='move' && a.x<0))
  assert.equal(h.tactic,'judge')
  ally.x=0
  assert.equal(decide(s,h).find(attack)?.target,judge.id)
  ally.hp=0
  s.time+=2
  const retreat=decide(s,h)
  assert.ok(!retreat.some(a=>a.target===judge.id))
  assert.ok(retreat.some(a=>a.type==='move' && a.x<h.x))
})

test('A supported solo attacker prioritizes an exposed keep over a healing defender',()=>{
  const [s,h]=battle()
  s.time=3000
  h.level=25
  const keep=unit(s,300,{kind:'base',hp:28000,maxHp:37500,range:800,damage:156})
  const ally=unit(s,275,{team:0,code:'hfoo'})
  keep.target=ally.id
  const foe=unit(s,110,{kind:'hero',hp:3000,maxHp:3000,code:'Otch',slot:5,level:25})
  h.target=foe.id
  assert.equal(decide(s,h).find(attack)?.target,keep.id)
  keep.invulnerable=true
  assert.notEqual(decide(s,h).find(attack)?.target,keep.id)
})

test('Melee heroes do not walk into unreachable cliff towers and ranged heroes can hit them',()=>{
  const [s,h]=battle()
  h.level=8
  const t=unit(s,500,{kind:'tower',approach:280,range:0,damage:0})
  assert.equal(decide(s,h).find(attack),undefined)
  h.range=550
  assert.equal(decide(s,h).find(attack)?.target,t.id)
})

test('Storm Bolt uses its Classic rank cost and range and cannot interrupt its own ready strike',()=>{
  const [s,h]=battle()
  h.level=9
  h.skillLevels=[0,3,0,0]
  const v=unit(s,615,{kind:'hero',code:'Uear',hp:500,maxHp:500})
  assert.equal(decide(s,h).find(cast),undefined)
  v.x=130
  h.mp=89
  assert.equal(decide(s,h).find(cast),undefined)
  h.mp=90
  h.windup={target:v.id,releaseAt:s.time+.1}
  assert.equal(decide(s,h).find(cast),undefined)
  delete h.windup
  assert.equal(decide(s,h).find(cast)?.target,v.id)
})

test('Classic bot decisions survive a save and replay including the attack timers',()=>{
  const slots=[0,1].flatMap(team=>[0,1].map(i=>({team,id:team*5+i,bot:true,level:4})))
  const s=createGame({slots,size:2,seed:103,rules:'classic'})
  step(s,48.5)
  const copy=JSON.parse(JSON.stringify(s))
  step(s,13.5)
  step(copy,13.5)
  assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(copy)))
})
