import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,command,migrateGame} from '../public/sim.js'
import {ITEMS,HEROES} from '../public/data.js'
import {chains,forge} from '../public/equipCatalog.js'
import {gearTick,ruleItem,purchasePlan,recommended,counterGear,shopBot} from '../public/equipment.js'
import {levelStats,heroStats} from '../public/heroStats19.js'

const gear=id=>ruleItem('classic',ITEMS.find(d=>d.id===id))
function setup(team=0){
  const s=createGame({size:1,rules:'classic',seed:53,slots:[{id:0,team:0,hero:'Hmkg'},{id:5,team:1,hero:'Uear'}]})
  const h=s.units.find(u=>u.slot===team*5)
  s.time=900 // All weapon and accessory release times have elapsed.
  const def=HEROES.find(d=>d.id===h.code)
  h.gold=100000
  h.wood=2000
  function issue(a){return command(s,h.slot,a)}
  const buy=item=>assert.equal(issue({type:'buy',item}),undefined,item)
  function gain(level){
    h.level=level
    levelStats(h,def)
    gearTick(s,h,.05,{emit(){},damage(){}})
  }
  return {s,h,def,issue,buy,gain}
}
test('V21 uses original price overrides and all 13 forge fees without mutating fast rules',()=>{
  for(const d of ITEMS){
    if(d.source.gold!=null&&!d.recipe)assert.deepEqual([gear(d.id).gold,gear(d.id).wood],[d.source.gold,d.source.wood])
    assert.equal(ruleItem('fast',d),d)
  }
  for(const [id,r] of Object.entries(forge)){
    const {s,h,buy,gain,issue}=setup(id==='I02J'?1:0)
    const d=gear(id)
    assert.equal(d.recipe.gold,r.gold)
    assert.equal(d.recipe.wood,r.wood)
    const before=JSON.stringify(h)
    assert.ok(issue({type:'buy',item:id}))
    assert.equal(JSON.stringify(h),before)
    for(const key of r.parts)buy(chains.find(c=>c.includes(key))?.[0]||key)
    gain(15)
    assert.deepEqual(h.items,r.parts)
    assert.deepEqual([h.gold,h.wood],[100000-d.gold+r.gold,2000-d.wood+r.wood])
    for(let i=0;i<4;i++){
      if(i>=2)s.time+=10
      buy('hslv')
    }
    const saved=h.wood
    h.wood=r.wood-1
    const poor=JSON.stringify(h)
    assert.ok(issue({type:'craft',item:id}))
    assert.equal(JSON.stringify(h),poor)
    h.wood=saved
    assert.deepEqual(purchasePlan(s,h,id).action,{type:'craft',item:id})
    assert.equal(issue({type:'craft',item:id}),undefined)
    assert.deepEqual(h.items,[id,'hslv','hslv','hslv','hslv'])
    assert.deepEqual([h.gold,h.wood],[100000-d.gold-600,2000-d.wood])
    assert.equal(issue({type:'sell',index:0,item:id}),undefined)
    assert.equal(h.gold,100000-d.gold-600+Math.floor(d.source.gold/2))
  }
})
test('V21 classic group limits, movement speed, deaths, missing HP and tomes survive equipment swaps',()=>{
  const {s,h,buy,gain,def,issue}=setup()
  const speed=h.speed
  buy('I00U');buy('I00Z')
  assert.equal(h.speed,speed+80)
  assert.equal(issue({type:'craft',item:'I02H'}),undefined)
  assert.equal(h.speed,speed+100)
  buy('I00M')
  h.hp-=20
  const prior=JSON.stringify(h)
  assert.ok(issue({type:'buy',item:'I00L'}))
  assert.equal(JSON.stringify(h),prior)
  assert.equal(issue({type:'classicShop',op:'buy',item:'tst2'}),undefined)
  gain(5)
  const base=heroStats(def,5,0,h.tomes)
  assert.equal(h.str,base.str+30)
  assert.equal(h.maxHp,base.maxHp+750)
  assert.equal(h.maxHp-h.hp,20)
  const copy=migrateGame(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(copy.units.find(u=>u.id===h.id).gearAttributes,{str:30,agi:30,int:30})
  h.hp=750
  assert.equal(issue({type:'sell',index:1}),undefined)
  assert.equal(h.hp,1)
  assert.equal(h.maxHp,base.maxHp)
  h.hp=0
  buy('I00R')
  assert.equal(h.hp,0)
  assert.equal(issue({type:'sell',index:1}),undefined)
  assert.equal(h.hp,0)
})
test('V21 plans reserve slots, avoid duplicate purchases while leveling and protect a full inventory',()=>{
  const {s,h,buy,gain}=setup()
  const id='I01S'
  assert.deepEqual(purchasePlan(s,h,id).action,{type:'buy',item:'ratf'})
  buy('ratf');buy('brac')
  const p=purchasePlan(s,h,id)
  assert.equal(p.action,undefined)
  assert.equal(p.pending[0].level,15)
  gain(15)
  assert.deepEqual(purchasePlan(s,h,id).action,{type:'craft',item:id})
  buy('hslv');buy('pclr');buy('stwp');buy('hlst')
  assert.ok(purchasePlan(s,h,'I02H').error)
  assert.equal(purchasePlan(s,h,'stwp').done,true)
  assert.deepEqual(purchasePlan(s,h,id).total,{gold:1000,wood:10})
})
test('V21 bots follow valid shop actions, prefer a roster counter and can complete an inventory',()=>{
  for(const role of ['fighter','archer','mage','assassin','support','tank']){
    const {s,h,issue,gain}=setup()
    h.difficulty=4
    assert.equal(recommended(h,s)[1],counterGear(s,h).id)
    for(let level=1;level<=50;level++){
      gain(level)
      shopBot(s,h,a=>assert.equal(issue(a),undefined,role+' '+JSON.stringify(a)),role)
    }
    assert.equal(h.items.length,6,role+' '+h.items.join(','))
    assert.ok(h.items.some(id=>forge[id]),role)
  }
})
test('V21 only upgrades one item per family on an individual level event',()=>{
  const {h,buy,gain}=setup()
  buy('ratf');buy('ratf');buy('clfm')
  gain(5)
  assert.deepEqual(h.items,['I01M','ratf','I02K'])
  gain(6)
  assert.deepEqual(h.items,['I01M','I01M','I02K'])
})
