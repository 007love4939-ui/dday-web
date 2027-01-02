import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync } from 'node:fs'
import { command,createGame,migrateGame,step } from '../public/sim.js'
import { HEROES } from '../public/data.js'
import { heroStats } from '../public/heroStats19.js'
import { classicItems,classicAtShop,classicStock } from '../public/classicShop19.js'
import { applyClassicHandicap,applyClassicUnit } from '../public/events19.js'

const get=(s,id=0)=>s.units.find(u=>u.kind==='hero'&&u.slot===id)
function fixture(rules='classic') {
  const s=createGame({rules,seed:77,size:2,slots:[
    {id:0,hero:'Hmkg',team:0},{id:1,hero:'Hamg',team:0},{id:5,team:1},{id:6,team:1}]})
  const h=get(s),ally=get(s,1),foe=get(s,5)
  for(const u of [h,ally,foe])if(u)Object.assign(u,{gold:80000,wood:900})
  const buy=(item,slot=0)=>command(s,slot,{type:'classicShop',op:'buy',item})
  return {s,h,ally,foe,buy}
}

test('Classic stores reject invalid orders, nonclassic actions and remote purchases without mutating state',()=>{
  for(const rules of ['classic','fast','training']){
    const {s,h,buy}=fixture(rules)
    if(rules!=='training')assert(classicAtShop(h))
    if(rules==='classic'){
      h.x=0
      assert(!classicAtShop(h))
    }
    const prev=JSON.stringify(s)
    for(const raw of ['__proto__','constructor','unknown','I00G','I013','tst2','I00F','flag'])assert(buy(raw))
    assert(command(s,0,{type:'classicShop',op:'sell',item:'tst2'}))
    assert.equal(JSON.stringify(s),prev)
    const sale=command(s,0,{type:'buy',item:'hslv'})
    if(rules==='classic')assert(sale)
    else assert.equal(sale,undefined)
  }
})
test('Classic portal uses 400 gold, one inventory slot, a one-second channel and no free HP',()=>{
  for(const interrupted of [false,true]){
    const {s,h}=fixture()
    const issue=a=>command(s,0,a),buy=()=>issue({type:'buy',item:'stwp'})
    h.gold=800
    const speed=h.speed
    assert.equal(buy(),undefined)
    assert.ok(buy())
    assert.deepEqual([h.items,h.gold,h.speed],[['stwp'],400,speed])
    assert.equal(issue({type:'sell',index:0}),undefined)
    assert.equal(h.gold,600)
    assert.equal(buy(),undefined)
    Object.assign(h,{x:0,y:-1952,hp:100})
    assert.equal(issue({type:'use',index:0,item:'stwp'}),undefined)
    assert.deepEqual([h.items,h.gold,h.speed],[[],200,speed])
    step(s,.95)
    assert.equal(h.x,0)
    assert.ok(h.portalAt)
    if(interrupted)issue({type:'stop'})
    const copy=JSON.parse(JSON.stringify(s))
    step(s,.05)
    step(copy,.05)
    assert.equal(classicAtShop(h),!interrupted)
    assert.equal(h.portalAt,undefined)
    assert.ok(h.hp<h.maxHp)
    assert.deepEqual(get(copy).x,h.x)
  }
})

test('Repair workers obey ownership, stock, range, budget, pause and saved orders',()=>{
  const {s,buy,h,ally}=fixture()
  const base=s.units.find(u=>u.kind==='base'&&u.team===0)
  const tower=s.units.find(u=>u.kind==='tower'&&u.team===0&&!u.spawner&&!u.approach)
  s.time=300
  s.nextRegular=s.nextWave=500
  base.hpRegen=0 // Isolate the worker from the periodic base regeneration at 05:00.
  base.hp-=2500
  assert.ok(buy('h00R'))
  assert.equal(buy('hpea'),undefined)
  const worker=s.units.find(u=>u.worker)
  assert.equal(worker.hp,1000)
  assert.equal(worker.owner,h.id)
  assert.equal(h.gold,79600)
  assert.ok(buy('wr19',ally.slot))
  assert.equal(buy('wr19'),undefined)
  step(s,.05)
  assert.equal(base.hp,12500)
  assert.equal(buy('wr19'),undefined)
  step(s,.05)
  assert.equal(worker.target,base.id)
  assert.ok(base.hp>12580&&base.hp<12585)
  assert.equal(h.gold,79598)
  assert.equal(h.wood,899)
  const clone=JSON.parse(JSON.stringify(s))
  step(s,1.5)
  step(clone,1.5)
  assert.equal(clone.units.find(u=>u.id===base.id).hp,base.hp)
  assert.equal(get(clone).gold,h.gold)
  h.gold=h.wood=0
  step(s,1.1)
  assert.equal(worker.outOfFunds,true)
  assert.equal(h.gold+h.wood,0)
  base.hp=base.maxHp
  tower.hp-=150
  const startX=worker.x,startY=worker.y
  step(s,1.5)
  assert.equal(worker.target,tower.id)
  assert.ok(Math.hypot(worker.x-startX,worker.y-startY)>45)
  tower.hp=0
  step(s,.1)
  assert.equal(worker.target,0)
  assert.equal(tower.hp,0)
})
test('No Repair can only be chosen by the first player of either team in the opening 15 seconds',()=>{
  const {s,buy}=fixture()
  assert.ok(buy('nr19',1))
  assert.equal(buy('nr19',5),undefined)
  assert.ok(buy('h00R',5))
  assert.ok(buy('hpea',0))
  assert.ok(buy('nr19',0))
  const late=fixture()
  late.s.time=15
  assert.ok(late.buy('nr19'))
  assert.match(late.buy('h00R',5),/285/)
  late.s.time=300
  assert.equal(late.buy('h00R',5),undefined)
  assert.ok(late.buy('h00R',5))
})

test('Shared stock replenishes in game time and alchemy does not count as gold earned',()=>{
  const {s,h,buy}=fixture()
  h.gold=800
  h.wood=4
  assert.equal(buy('I00G'),undefined)
  assert.deepEqual([h.gold,h.wood,h.earned],[0,10,0])
  assert(buy('I00G'))
  assert.equal(buy('I00H'),undefined)
  assert.deepEqual([h.gold,h.wood,h.earned],[800,0,0])
  assert(buy('I00H'))
  for(let i=0;i<29;i++)assert.equal(buy('I00G',1),undefined)
  assert(buy('I00G'))
  assert.equal(buy('I00G',5),undefined)
  const item=classicItems.find(d=>d.id==='I00G')
  s.time=29.99
  assert.equal(classicStock(s,0,item).count,0)
  s.time=30
  assert.equal(buy('I00G'),undefined)
  assert.equal(classicStock(s,0,item).wait,30)
  s.time=930
  assert.equal(classicStock(s,0,item).count,30)
})
test('Tomes preserve missing HP and MP, add stats permanently and share XP progression with leveling',()=>{
  const {s,h,buy}=fixture()
  h.hp-=90
  h.mp-=12
  const base=heroStats(HEROES.find(d=>d.id===h.code))
  for(const k of ['tst2','tdx2','tin2','tpow','manh'])assert.equal(buy(k),undefined)
  assert.deepEqual(h.tomes,{str:3,agi:3,int:3,hp:50})
  assert.equal(h.items.length,0)
  assert.equal(h.maxHp,base.maxHp+125)
  assert.equal(h.maxMp,base.maxMp+45)
  assert.equal(h.damage,base.damage+3)
  assert.equal(h.maxHp-h.hp,90)
  assert.equal(h.maxMp-h.mp,12)
  assert.equal(buy('tgxp'),undefined)
  assert.deepEqual([h.level,h.xp,h.points],[2,100,2])
  assert.equal(buy('I00W'),undefined)
  const state=migrateGame(JSON.parse(JSON.stringify(s)))
  const after=get(state)
  assert.deepEqual(after.tomes,{str:5,agi:5,int:5,hp:50})
  const ref=heroStats(HEROES.find(d=>d.id===h.code),after.level)
  assert.equal(after.maxHp,ref.maxHp+175)
  assert.equal(after.maxMp,ref.maxMp+75)
  assert.equal(after.damage,ref.damage+5)
  assert.equal(after.maxHp-after.hp,90)
  assert.equal(after.maxMp-after.mp,12)
  assert.equal(after.items.length,0)
})
test('Shop replacement and flags follow the 1755s and 1805s triggers with additive handicap',()=>{
  const {s,h,buy}=fixture()
  const base=s.units.find(u=>u.team===0&&u.kind==='base')
  const max=base.maxHp
  base.hp=max/2
  s.time=1754
  assert(buy('flag'))
  assert(buy('tstr'))
  s.time=1755
  assert(buy('tst2'))
  assert(buy('oflg'))
  assert.equal(buy('tstr'),undefined)
  assert.equal(buy('I013'),undefined)
  const hp=h.maxHp
  assert.equal(buy('flag'),undefined)
  assert(buy('flag'))
  assert.equal(base.maxHp,Math.round(max*1.3))
  assert.equal(base.hp,Math.round(base.maxHp/2))
  assert.equal(h.maxHp,hp)
  s.tithe=true
  applyClassicHandicap(s,0)
  assert.equal(base.maxHp,Math.round(max*1.6))
  for(let i=0;i<3;i++){
    s.time=1805+2*i
    const wood=h.wood
    assert.equal(buy('flag'),undefined)
    assert.equal(h.wood,wood-(i===2?0:20))
  }
  assert.equal(base.maxHp,Math.round(max*2.5))
  s.time+=2
  assert(buy('flag'))
  const newCreep=applyClassicUnit(s,{kind:'creep',team:0},'hfoo')
  const original=applyClassicUnit({...s,tithe:false,flagCount:[0,0]},{kind:'creep',team:0},'hfoo')
  assert.equal(newCreep.maxHp,Math.round(original.maxHp*2.5))
})
test('Transfers credit only another ally, with neither distance restriction nor farming credit',()=>{
  const {s,h,ally}=fixture()
  h.x=0
  const send=(target,gold,wood)=>command(s,0,{type:'classicShop',op:'transfer',target,gold,wood})
  const prev=JSON.stringify(s)
  for(const target of [0,5,6,'1',null,-1,{},33])assert(send(target,5,2))
  for(const n of [NaN,Infinity,-1,1.1,1e9,'100',null,{}])assert(send(1,n,0))
  assert(send(1,0,0))
  assert(send(1,1,901))
  assert.equal(JSON.stringify(s),prev)
  assert.equal(send(1,1234,5),undefined)
  assert.deepEqual([h.gold,h.wood,ally.gold,ally.wood,ally.earned],[78766,895,81234,905,0])
})
test('Revival shortens pending timers on both teams, preserves living heroes and respects stock',()=>{
  const {s,h,ally,foe,buy}=fixture()
  s.time=60
  assert(buy('I00V'))
  h.hp=foe.hp=0
  h.respawn=13
  foe.respawn=19
  s.time=59
  assert(buy('I00V'))
  s.time=60
  assert.equal(buy('I00V'),undefined)
  assert.deepEqual([h.respawn,foe.respawn,ally.respawn],[1,1,0])
  assert.deepEqual([h.hp,foe.hp],[0,0])
  assert(buy('I00V',1))
  step(s,1)
  assert.equal(h.hp,h.maxHp)
  assert.equal(foe.hp,foe.maxHp)
})
test('Every Classic item has an icon and each hire uses a supported model and its own combat row',()=>{
  for(const d of classicItems)assert(existsSync(new URL('../public/'+d.icon,import.meta.url)),d.icon)
  for(const d of classicItems.filter(d=>d.unit)){
    const {s,buy}=fixture()
    assert(buy(d.id,d.team?0:5))
    if(d.start)assert(buy(d.id,d.team?5:0))
    s.time=201
    assert.equal(buy(d.id,d.team?5:0),undefined)
    const units=s.units.filter(u=>u.hired)
    assert.equal(units.length,d.neutral?3:1)
    for(const u of units){
      assert.equal(u.mapCode,d.unit)
      assert(u.hp>1&&u.damage>1)
      assert.equal(u.team,d.neutral?2:d.team)
      assert.equal(u.owner,d.neutral?undefined:get(s,d.team?5:0).id)
      assert(existsSync(new URL('../public/assets/models/'+u.code+'.bin',import.meta.url)),u.code)
    }
    step(s,.1)
  }
})
