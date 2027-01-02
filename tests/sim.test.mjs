import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, command, step } from '../public/sim.js'
import { HEROES, ITEMS } from '../public/data.js'
import { walkable, LANES, BASES } from '../public/world.js'
import { findPath } from '../public/nav.js'

const sides = [0,1].map(t=>HEROES.filter(h=>h.team===t))
function battle(size=1, rules='classic', bot=false, level=1) {
  return createGame({rules,size,seed:763,
    slots:sides.flatMap((teamHeroes,team)=>Array.from({length:size},(_,i)=>({
      id:team*5+i, hero:teamHeroes[i].id, team, bot, name:'player'+(team*5+i), level
    })))})
}
const player=(s,id=0)=>s.units.find(u=>u.slot===id)
const exact = x=>JSON.parse(JSON.stringify(x))
const near = (u,p,tolerance=40)=>Math.hypot(u.x-p[0],u.y-p[1])<tolerance

test('Dedicated attacks stop after losing their target, even with other enemies in reach',()=>{
  for(const only of ['creep','tower']){
    const s=battle(),me=player(s),enemy=player(s,5)
    const target=s.units.find(u=>u.kind==='tower'&&u.team===1)
    Object.assign(target,{kind:only,x:me.x+20,y:me.y,invulnerable:false,hp:3000,stun:20})
    Object.assign(enemy,{x:me.x+25,y:me.y,stun:20})
    assert.ok(command(s,0,{type:'attack',target:enemy.id,only}))
    assert.equal(command(s,0,{type:'attack',target:target.id,only}),undefined)
    assert.equal(me.attackOnly,only)
    step(s,.05)
    assert.equal(target.hp,3000)
    step(s,.75)
    assert.ok(target.hp<3000)
    target.hp=0
    step(s,.2)
    assert.equal(me.mode,'stop')
    assert.equal(me.target,0)
    assert.equal(me.attackOnly,undefined)
    assert.equal(command(s,0,{type:'attack',target:enemy.id}),undefined)
    assert.equal(me.target,enemy.id)
  }
})

test('Invalid commands cannot spoof a slot, mutate actions, spend money or point outside the map',()=>{
  const s=battle(), me=player(s)
  const ally=s.units.find(u=>u.team===0 && u.kind==='tower')
  const before=exact(s)
  for (const a of [null,5,'auto',{},[],{type:'attack',target:ally.id},{type:'cast',index:0.1},
    {type:'cast',index:97},{type:'cast',index:3},{type:'upgrade',index:-1},{type:'upgrade',index:3},
    {type:'sell',index:'0'},{type:'sell',index:0},{type:'buy',item:'constructor'},
    {type:'move',x:NaN,y:0},{type:'move',x:0,y:'24'},{type:'move',x:1e9,y:0},
    {type:'order',order:'toString'},{type:'__proto__'},{type:'hero',damage:9999}]) {
    assert.equal(typeof command(s,me.slot,a),'string',JSON.stringify(a))
  }
  for(const id of [null,undefined,'0',99,-1,{},NaN]) assert.ok(command(s,id,{type:'auto'}))
  assert.deepEqual(exact(s),before)
  me.bot=true
  assert.ok(command(s,me.slot,{type:'stop'}))
  me.bot=false
  const order={type:'move',slot:5,x:64,y:-1936}
  assert.equal(command(s,0,order),undefined)
  order.x=-1200
  assert.equal(me.goal.x,64)
  assert.equal(player(s,5).mode,'guard')
})

test('Classic wave timing and faction spawns agree with JASS',()=>{
  const s=battle()
  step(s,14.95)
  assert.equal(s.wave,0)
  step(s,0.05)
  assert.equal(s.wave,1)
  assert.equal(s.nextWave,60)
  for (const [lane,route] of LANES.entries()) for (const t of [0,1]) {
    const creeps=s.units.filter(u=>u.kind==='creep' && u.lane===lane && u.team===t)
    assert.equal(creeps.length,2)
    for(const u of creeps) {
      assert.equal(u.code,t?'ntrv':'nrel')
      assert.ok(near(u,t?route.at(-1):route[0],160))
    }
  }
  step(s,45)
  assert.equal(s.wave,2)
  assert.equal(s.nextWave,70)
  step(s,10)
  assert.equal(s.wave,3)
  assert.equal(s.nextWave,80)
})

test('A move detours around blocked cliffs and legacy recall cannot return or heal a hero',()=>{
  const s=battle(), h=player(s)
  const target=[900,416]
  Object.assign(h,{x:-930,y:-3650})
  // Keep the route clear of the first wave.
  s.nextWave=90
  assert.equal(walkable(64,-1200),false)
  assert.ok(walkable(h.x,h.y))
  assert.equal(command(s,0,{type:'move',x:target[0],y:target[1]}),undefined)
  let crossed=false
  // Follow the real WPM detour. Each waypoint may cost one extra tick.
  const route=findPath(h.x,h.y,...target)
  const length=route.reduce((sum,p,i)=>{
    const prev=i ? route[i-1] : h
    return sum+Math.hypot(p.x-prev.x,p.y-prev.y)
  },0)
  assert.ok(length>Math.hypot(target[0]-h.x,target[1]-h.y)&&length<9500)
  const ticks=Math.ceil(20*length/h.speed)+route.length+2
  for(let i=0;i<ticks && h.mode==='move';i++) {
    step(s,0.05)
    assert.ok(walkable(h.x,h.y))
    if (Math.abs(h.x-64)>1000 && Math.abs(h.y+1200)<32) crossed=true
  }
  assert.ok(crossed)
  assert.equal(h.mode,'guard')
  assert.ok(near(h,target))
  h.hp=20
  assert.ok(command(s,0,{type:'recall'}))
  step(s,3.1)
  assert.ok(near(h,target))
  assert.ok(h.hp<h.maxHp)
})

test('A legacy recall cannot bypass the rules even with a scroll in the bag',()=>{
  for(const rules of ['classic','fast','training','survival','custom','random','mid']){
    const s=battle(1,rules),h=player(s)
    Object.assign(h,{items:['stwp'],x:0,y:-1952,hp:100})
    const before=exact(h)
    assert.equal(command(s,0,{type:'recall'}),'Lệnh không hợp lệ')
    assert.deepEqual(exact(h),before)
  }
})

test('Mercury can still use her own learned Town Portal with no scroll',()=>{
  const s=createGame({rules:'classic',size:1,seed:42,slots:[{id:0,hero:'H00S',team:0,bot:false}]})
  const h=player(s)
  Object.assign(h,{x:0,y:-1952,hp:120,mp:500,level:5,points:1})
  const index=HEROES.find(d=>d.id===h.code).skills.findIndex(d=>d.id==='A035')
  assert.equal(command(s,0,{type:'upgrade',index}),undefined)
  assert.equal(command(s,0,{type:'cast',index,x:h.x,y:h.y}),undefined)
  assert.ok(near(h,BASES[0],650))
  assert.ok(h.mp<500 && h.cd[index]>0)
  assert.equal(h.hp,120)
  assert.deepEqual(h.items,[])
})

test('Incoming damage interrupts a paid scroll, deaths pay bounty and respawn counts down',()=>{
  const s=battle(), a=player(s), b=player(s,5)
  Object.assign(a,{x:0,y:-1952})
  Object.assign(b,{x:90,y:-1952})
  b.items=['stwp']
  assert.equal(command(s,5,{type:'use',index:0,item:'stwp'}),undefined)
  command(s,0,{type:'attack',target:b.id})
  step(s,0.1)
  assert.ok(b.portalAt>s.time)
  step(s,.65)
  assert.equal(b.portalAt,undefined)
  assert.ok(b.hp<b.maxHp)
  b.hp=1
  const initial=a.gold
  // The second attack uses the hero's weapon cooldown and agility.
  step(s,a.attackAt-s.time+.65)
  assert.equal(b.hp,0)
  assert.equal(b.deaths,1)
  assert.equal(a.kills,1)
  assert.deepEqual(s.score,[1,0])
  assert.ok(a.gold>=initial+500)
  assert.ok(s.events.some(e=>e.kind==='kill'))
  assert.ok(command(s,5,{type:'move',x:0,y:-1952}))
  step(s,b.respawn)
  assert.equal(b.respawn,0)
  assert.equal(b.hp,b.maxHp)
  assert.deepEqual([b.x,b.y],[6128,-2176])
})

test('Inventory cap, cooldowns, mana, level requirements and actions while stunned',()=>{
  const s=battle(), a=player(s), b=player(s,5)
  a.gold=a.wood=1e6
  const item=ITEMS[0].id
  // Wait for each new copy in the shared shop. The seventh must be in stock
  // so that this assertion tests inventory capacity independently of supply.
  for(let i=0;i<6;i++){
    assert.equal(command(s,0,{type:'buy',item}),undefined)
    s.time+=10
  }
  assert.match(command(s,0,{type:'buy',item}),/6 ô/)
  assert.equal(a.items.length,6)
  a.points=2
  assert.ok(command(s,0,{type:'upgrade',index:3}))
  a.level=6
  assert.equal(command(s,0,{type:'upgrade',index:3}),undefined)
  assert.equal(a.skillLevels[3],1)
  assert.ok(command(s,0,{type:'upgrade',index:3}))
  const i=sides[0][0].skills.findIndex(d=>d.kind==='stun')
  assert.ok(i>=0)
  assert.equal(command(s,0,{type:'upgrade',index:i}),undefined)
  assert.ok(command(s,0,{type:'cast',index:i,target:b.id}))
  Object.assign(a,{x:40,y:-1952})
  Object.assign(b,{x:150,y:-1952})
  const cast={type:'cast',index:i,target:b.id}
  a.mp=0
  assert.ok(command(s,0,cast))
  a.mp=a.maxMp
  assert.equal(command(s,0,cast),undefined)
  assert.ok(command(s,0,cast))
  assert.equal(b.stun,0)
  b.items=['stwp']
  assert.equal(command(s,5,{type:'use',index:0,item:'stwp'}),undefined)
  step(s,.55)
  assert.equal(b.portalAt,undefined)
  b.items=['stwp']
  assert.equal(command(s,5,{type:'use',index:0,item:'stwp'}),'Đang bị choáng')
  assert.ok(a.mp<a.maxMp && a.cd[i]>0 && b.stun>0)
})

test('Serialized snapshots replay identically with resumed AI and lane orders',()=>{
  const s=battle(3,'fast',true,3)
  player(s,0).bot=false
  command(s,0,{type:'auto'})
  command(s,0,{type:'order',order:'push'})
  step(s,12.5)
  const clone=exact(s)
  for(let i=0;i<200;i++) { step(s,0.05); step(clone,0.05) }
  assert.deepEqual(exact(clone),exact(s))
  assert.equal(s.orders[0],null)
  assert.ok(s.events.length<=24)
})

test('Castle destruction locks winner and freezes all subsequent updates',()=>{
  const s=battle()
  const h=player(s)
  const fort=s.units.find(u=>u.kind==='base'&&u.team===1)
  Object.assign(h,{x:fort.x-145,y:fort.y})
  fort.hp=1
  assert.equal(command(s,0,{type:'attack',target:fort.id}),undefined)
  step(s,1)
  assert.equal(s.winner,0)
  const snapshot=exact(s)
  assert.ok(command(s,0,{type:'auto'}))
  step(s,10)
  assert.deepEqual(exact(s),snapshot)
})

test('AI economy, navigation and win conditions across all team sizes and difficulties',()=>{
  for(const [difficulty,size] of [1,2,3,5].entries()) {
    const s=battle(size,'fast',true,difficulty)
    while(s.time<1400 && s.winner===null) {
      step(s,4)
      for(const u of s.units){
        assert.ok(Number.isFinite(u.hp+u.damage+u.x+u.y+u.armor))
        assert.ok(u.hp>=0 && u.hp<=u.maxHp)
        if(u.speed>0) assert.ok(walkable(u.x,u.y))
      }
    }
    assert.ok(s.winner===0||s.winner===1,'No result '+size+'v'+size)
    assert.equal(s.units.find(u=>u.kind==='base'&&u.team!==s.winner).hp,0)
    assert.ok(s.units.some(u=>u.kind==='hero'&&u.items.length>0))
    assert.ok(s.units.some(u=>u.kind==='hero'&&u.level>1))
  }
})
