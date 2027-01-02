import {classicSkill} from '../public/classicSkill19.js'
import {learning} from '../public/learningRules.js'
import { forge,chains } from '../public/equipCatalog.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEROES,ITEMS } from '../public/data.js'
import { createGame,step,command } from '../public/sim.js'
const pools=[0,1].map(t=>HEROES.filter(h=>h.team===t))
function solo(n,team=0,i=0,rules='classic'){
 const slots=pools.flatMap((p,t)=>Array.from({length:n},(_,k)=>({id:t*5+k,team:t,name:p[(i+k)%p.length].name,hero:p[(i+k)%p.length].id,bot:t!==team||k!==0,level:2})))
 return createGame({size:n,rules,slots,seed:i+1066})
}
test('Every slot and side, both rule sets, manual and AI handoff',()=>{
 for(const t of [0,1]) for(const size of [1,2,3,5])for(const rules of ['classic','fast']){
  const game=solo(size,t,1,rules)
  const hs=game.units.filter(u=>u.kind==='hero')
  assert.equal(hs.length,2*size)
  assert.equal(hs.filter(u=>u.bot).length,2*size-1)
  const me=hs.find(u=>!u.bot)
  assert.equal(me.team,t)
  assert.equal(command(game,me.slot,{type:'auto'}),undefined)
  assert.ok(me.auto)
  step(game,.25)
  assert.equal(command(game,me.slot,{type:'stop'}),undefined)
  assert.equal(me.auto,false)
  for(const order of ['group','attack','defend','back','follow','push']) {
   assert.equal(command(game,me.slot,{type:'order',order}),undefined)
   assert.equal(game.orders[t].order,order)
  }
  assert.equal(game.lanes.length,rules==='classic'?3:Math.min(3,size))
 }
})
test('All 78 hero entries instantiate and all active skills cast with an eligible target',()=>{
 let count=0,total=0
 for (const t of [0,1])for(const [i,data] of pools[t].entries()) {
   const s=solo(1,t,i)
   const h=s.units.find(u=>u.slot===t*5)
   const enemy=s.units.find(u=>u.kind==='hero'&&u.team!==t)
   assert.equal(h.code,data.id)
   for(const [index,skill] of data.skills.entries()){
    total++
    if(skill.kind==='passive')continue
    const a=structuredClone(s),b=a.units.find(u=>u.id===h.id),e=a.units.find(u=>u.id===enemy.id)
    b.x=0;b.y=-1952;e.x=150;e.y=-1952
    b.level=16;b.skillLevels=[4,4,4,3];b.mp=b.maxMp=999;b.hp-=100
    const r=b.skillLevels[index]=learning(b,index).max
    const d=classicSkill(a,skill,r)
    const target=d.kind==='heal'||d.allyTarget?b:e
    const err=command(a,b.slot,{type:'cast',index,target:target.id,x:target.x,y:target.y})
    if(d.passiveAura){
      assert.equal(err,'Kỹ năng bị động',data.id+'/'+d.id)
      assert.equal(b.cd[index],0)
      continue
    }
    assert.equal(err,undefined,data.id+'/'+skill.name+' '+err)
    if(d.type==='manaShield'){
      assert.ok(b.shellUntil>a.time)
      assert.equal(b.cd[index],d.cd)
    }else if(skill.id==='AEim'){
      assert.equal(b.cd[index],0)
      assert.ok(b.immolate)
    }else assert.ok(b.cd[index]>0,data.id+'/'+skill.id)
    step(a,.15)
    assert.ok(a.units.every(v=>Number.isFinite(v.hp+v.x+v.y)))
    count++
   }
 }
 console.log({total,activeSkills:count})
 assert.equal(total,312)
})
test('Classic active-only items preserve stats, selling restores base stats',()=>{
 for (const d of ITEMS) {
  let s=solo(1),h=s.units.find(u=>u.slot===0)
  s.time=900
  h.gold=h.wood=99999
  const stats=()=>[h.maxHp,h.damage,h.armor,h.speed,h.maxMp,{...h.gear},h.agi,h.str,h.int]
  const initial=stats()
  if (forge[d.id] || chains.some(c=>c.slice(1).includes(d.id)) || ['I008','I009','prvt','rwiz','spro','I00Y'].includes(d.id)){
    assert.ok(command(s,0,{type:'buy',item:d.id}),d.id+' cannot be bought directly as gear by Light')
    assert.deepEqual(stats(),initial)
    assert.deepEqual(h.items,[])
    continue
  }
  assert.equal(command(s,0,{type:'buy',item:d.id}),undefined,d.id)
  if(['stwp','I000','I009'].includes(d.id))assert.deepEqual(stats(),initial,d.name)
  else assert.notDeepEqual(stats(),initial,d.name)
  assert.equal(command(s,0,{type:'sell',index:0}),undefined)
  assert.deepEqual(stats(),initial,d.name)
 }
})
