import assert from 'node:assert/strict'
import test from 'node:test'
import { command,createGame,migrateGame } from '../public/sim.js'
import { classicItems,classicStock } from '../public/classicShop19.js'
import { offers30,shops30 } from '../public/trade30.js'
import { purchasePlan,recommended,shopBot } from '../public/equipment.js'
import { teamView } from '../public/vision22.js'
import { goods30 } from '../public/marketData30.js'

function setup(team=0,rules='classic'){
  const s=createGame({rules,size:2,seed:103,slots:[{id:0,team:0,hero:'Hmkg'},{id:1,team:0,hero:'Hamg'},
    {id:5,team:1},{id:6,team:1}]})
  const [h,ally,foe]=[team*5,team*5+1,(1-team)*5].map(slot=>s.units.find(u=>u.slot===slot))
  for(const u of [h,ally,foe])Object.assign(u,{gold:90000,wood:900})
  const order=(item,who=h,type='classicShop')=>command(s,who.slot,{type,item,op:'buy'})
  const buy=(item,who=h)=>order(item,who,'buy')
  const craft=(item,who=h)=>order(item,who,'craft')
  const shop=(id,who=h,state=s)=>shops30(state).find(b=>b.team===who.team&&(b.items.includes(id)||b.units.includes(id)))
  const row=(id,state=s)=>offers30(state,h,shop(id,h,state)).find(x=>x.id===id)
  const market=(item,who=h)=>command(s,who.slot,{type:'market30',site:shop(item,who).id,item})
  return {s,h,ally,foe,order,buy,craft,row,market}
}
for(const team of [0,1]){
  const worker=team?'h00R':'hpea',cannon=team?'u00I':'u00H'
  const wings=team?'I00Y':'I00Z',boots=team?'I02J':'I02H',scroll=team?'I02I':'I02G'
  test('V43 worker release and replenishment • team '+team,()=>{
    const {s,h,ally,foe,order,market,row}=setup(team)
    s.fog=true
    for(const t of [0,299.95]){
      s.time=t
      const before=JSON.stringify(s)
      assert.equal(order(worker),market(worker))
      assert.match(order(worker),/Chờ/)
      assert.equal(JSON.stringify(s),before)
    }
    s.time=300
    assert.equal(order(worker,ally),undefined)
    assert.equal(s.units.at(-1).owner,ally.id)
    assert.equal(ally.gold,89600)
    assert.equal(order(team?'hpea':'h00R',foe),undefined)
    assert.match(market(worker),/1500/)
    for(const state of [teamView(s,team),migrateGame(JSON.parse(JSON.stringify(s)))])
      assert.equal(row(worker,state).wait,1500)
    s.time=1799.95
    assert.match(order(worker),/Chờ 1 giây/)
    s.time=1800
    assert.equal(market(worker),undefined)
    assert.equal(h.gold,89600)
    assert.match(order(worker,ally),/1500/)
  })
  test('V43 cannon capacity, rolling recharge and old save • team '+team,()=>{
    const {s,h,ally,order,market,row}=setup(team)
    assert.equal(row(cannon).count,3)
    for(let i=0;i<3;i++)assert.equal(market(cannon,ally),undefined)
    assert.match(order(cannon),/200/)
    s.time=199.95
    assert.match(order(cannon),/Chờ 1 giây/)
    s.time=200
    assert.equal(order(cannon),undefined)
    assert.match(market(cannon),/200/)
    assert.equal(h.gold,89200)
    s.time=800
    assert.equal(row(cannon).count,3)
    const pool=s.classicStock[team]
    pool['market_'+worker]={left:0,since:400}
    pool['market_'+cannon]={left:1,since:710}
    pool[cannon]={left:0,since:750}
    const prior=JSON.stringify(s)
    assert.equal(row(worker).wait,1100)
    assert.equal(row(cannon).wait,110)
    assert.match(order(cannon),/110/)
    assert.equal(JSON.stringify(s),prior)
    s.time=910
    assert.equal(order(cannon),undefined)
    assert.equal(pool['market_'+cannon],undefined)
    assert.equal(row(cannon).wait,200)
  })
  test('V43 B gear, team-specific boots and token recharge • team '+team,()=>{
    const {s,h,ally,market,buy,craft,row}=setup(team)
    assert.equal(recommended(h,s)[0],boots)
    assert.equal(buy(wings),market(wings))
    assert.match(purchasePlan(s,h,wings).error,/5 giây/)
    assert.ok(buy(team?'I00Z':'I00Y'))
    assert.ok(buy('I009'))
    assert.equal(buy('I00U'),undefined)
    assert.equal(market('I00U',ally),undefined)
    assert.equal(row('I00U').count,0)
    assert.match(buy('I00U'),/10 giây/)
    s.time=5
    assert.equal(buy(wings),undefined)
    assert.match(market(wings,ally),/10 giây/)
    assert.equal(craft(boots),undefined)
    assert.deepEqual(h.items,[boots])
    assert.equal(row(scroll).count,0)
    assert.equal(row(scroll).wait,1)
    s.time=6
    assert.equal(row(scroll).count,1)
    s.time=15
    assert.equal(market(wings,ally),undefined)
    assert.equal(market(scroll,ally),undefined)
    assert.deepEqual(ally.items,[boots])
    assert.deepEqual([h.gold,h.wood],[ally.gold,ally.wood])
  })
  test('V43 healing offer is instant without a bag slot and uses the same counter • team '+team,()=>{
    const {s,h,market,buy,order,row}=setup(team)
    const id=team?'I00B':'I008'
    assert.ok(order(id))
    assert.ok(buy('I008'))
    h.hp-=30
    assert.equal(order(id),undefined)
    assert.equal(h.hp,h.maxHp)
    assert.equal(row(id).count,4)
    h.hp-=50
    assert.equal(market(id),undefined)
    assert.equal(h.hp,h.maxHp)
    assert.equal(row(id).count,3)
    assert.deepEqual([h.gold,h.wood,h.items],[88000,880,[]])
    assert.equal(s.classicStock[team][id].left,3)
  })
}
test('V43 both One Ring outcomes consume I02B and failed transactions remain atomic',()=>{
  const {s,h,ally,market,buy,craft,row}=setup()
  s.time=500
  assert.equal(buy('IC03'),undefined)
  assert.equal(buy('I00R'),undefined)
  s.time=600
  assert.equal(market('IC16',ally),undefined)
  assert.equal(market('I00R',ally),undefined)
  assert.equal(craft('I02C'),undefined)
  const prior=JSON.stringify(s)
  assert.match(market('I02B',ally),/1 giây/)
  assert.match(craft('I02A',ally),/1 giây/)
  assert.equal(JSON.stringify(s),prior)
  s.time=601
  assert.equal(market('I02B',ally),undefined)
  assert.deepEqual(h.items,['I02C'])
  assert.deepEqual(ally.items,['I02A'])
  assert.equal(row('I02B').count,0)
})
test('V43 bots skip depleted inventory and transition between release times',()=>{
  for(const team of [0,1]){
    const {s,h,market}=setup(team)
    const botIssue=a=>assert.equal(command(s,h.slot,a),undefined,JSON.stringify(a))
    for(let i=0;i<3;i++)assert.equal(market('hlst'),undefined)
    h.items=[]
    h.gold=800
    shopBot(s,h,botIssue,'fighter')
    assert.ok(!h.items.includes('hlst'))
    s.time=10
    h.gold=800
    h.items=[]
    shopBot(s,h,botIssue,'fighter')
    assert.deepEqual(h.items,['hlst'])
  }
})
test('V43 all B army, trade and tome entries use the physical prices and capacities',()=>{
  for(const d of classicItems){
    const g=goods30[d.id]
    assert.deepEqual([d.gold,d.wood,d.stock,d.regen,d.start],[g.gold,g.wood,g.stock,g.regen,d.flag?1755:g.start],d.id)
    assert.equal(classicStock({rules:'classic',time:1800},0,d).count,g.stock)
  }
})
test('V43 accelerated quick-buy is independent from Classic releases',()=>{
  const {buy,h}=setup(0,'fast')
  assert.equal(buy('I000'),undefined)
  assert.equal(buy('I00Y'),undefined)
  assert.deepEqual(h.items,['I000','I00Y'])
})
