import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spells} from '../public/abilityData.js'
import {applyBuffRank25,castBuff25} from '../public/classicBuff25.js'
import {attackDamage25,armor25,tick25,clear25} from '../public/status25.js'

const ranks={ANbr:4,A009:3,A00I:2,A00B:4,A06J:2,A064:4,AUfa:4,ANms:4,A08U:4}
function view(id,r){
  const d={id,levelData:spells[id],classicRank:r}
  applyBuffRank25(d,r)
  return Object.freeze(d)
}
function setup(){
  const s={rules:'classic',time:7,units:[]}
  const add=(x,props={})=>{
    const u={x,y:100,id:s.units.length+1,team:0,hp:200,mp:300,armor:2,kind:'hero',...props}
    s.units.push(u)
    return u
  }
  const h=add(0)
  const cast=(id,r,t=h,source=h)=>assert.equal(castBuff25(s,source,view(id,r),r,t,t,{}),true,id)
  const at=time=>{
    s.time=time
    for(const u of s.units)tick25(s,u)
  }
  return {s,h,add,cast,at}
}

test('Buff previews contain up to four localized values for every learnable rank',()=>{
  for(const [id,max] of Object.entries(ranks)){
    for(let r=1;r<=max;r++){
      const d=view(id,r)
      assert.ok(d.desc&&d.metrics25.length>0&&d.metrics25.length<=4,id)
      for(const [key,value] of d.metrics25){
        assert.equal(typeof key,'string')
        assert.equal(typeof value,'string')
        assert.doesNotMatch(value,/NaN|Infinity|undefined|null/)
      }
    }
  }
  assert.equal(castBuff25({}, {}, {id:'AHtb'}),false)
})
test('Battle Roar grants flat allied damage and coexists with Strength of Justice',()=>{
  const {h,add,cast,at}=setup()
  const ally=add(view('ANbr',4).radius,{kind:'creep'})
  const others=[add(ally.x+1),add(1,{team:1}),add(2,{kind:'tower'}),add(3,{hp:0}),add(4,{kind:'base'})]
  cast('ANbr',4)
  assert.equal(attackDamage25(h,25),65)
  assert.equal(attackDamage25(ally,200),240)
  for(const u of others)assert.equal(u.fx25,undefined)
  cast('A009',3)
  assert.equal(attackDamage25(h,25),215)
  assert.equal(attackDamage25(ally,200),240)
  assert.equal(h.fx25.taken,undefined)
  at(9)
  cast('ANbr',1,ally,ally)
  assert.equal(attackDamage25(h,25),215)
  at(37)
  assert.equal(attackDamage25(h,25),185)
  at(39)
  assert.equal(attackDamage25(h,25),175)
  at(47)
  assert.equal(attackDamage25(h,25),25)
})
test('Ninja Strike separates the AHds immunity from the A00H speed effects',()=>{
  for(const rank of [1,2]){
    const {h,cast,at}=setup()
    cast('A00I',rank)
    assert.equal(h.immuneUntil,7+rank*1.5)
    at(66.99)
    assert.deepEqual(h.fx25,{rate:1,speed:1})
    at(67)
    assert.equal(h.fx25,undefined)
  }
})
test('Berserker distinguishes movement, attack speed and vulnerability at each rank',()=>{
  for(const [r,speed,rate,taken,duration] of [[1,.2,.35,.5,12],[2,.3,.4,.4,15],[3,.4,.5,.35,20],[4,.5,.6,.3,25]]){
    const {h,cast,at}=setup()
    cast('A00B',r)
    at(7+duration-.01)
    assert.deepEqual(h.fx25,{speed,rate,taken})
    at(7+duration)
    assert.equal(h.fx25,undefined)
  }
})
test('Voodoo Shield carries A06F stun duration and provides no extra health',()=>{
  for(const r of [1,2]){
    const {h,cast,at}=setup()
    cast('A06J',r)
    assert.equal(h.shield,undefined)
    at(7+5*(1+r)-.01)
    assert.equal(h.fx25.voodoo,3)
    at(7+5*(1+r))
    assert.equal(h.fx25,undefined)
  }
})
test('Frost Armor selects a friendly hero or creep within range and expires independently',()=>{
  for(const [i,armor] of [5,7,9,12].entries()){
    const {h,add,cast,at}=setup()
    const target=add(800,{kind:i%2?'hero':'creep'})
    for(const u of [add(801),add(0,{team:1}),add(1,{kind:'tower'}),add(2,{hp:0})]){
      cast('AUfa',i+1,u)
      assert.equal(u.fx25,undefined)
    }
    cast('AUfa',i+1,target)
    assert.equal(armor25(target),2+armor)
    assert.equal(target.fx25.frost,5)
    assert.equal(target.shield,undefined)
    assert.equal(h.fx25,undefined)
    at(52)
    assert.equal(armor25(target),2)
    cast('AUfa',i+1)
    assert.equal(armor25(h),2+armor)
  }
})
test('Spirit Link uses the selected ally as center, rank cap, eligibility and stable id ties',()=>{
  for(const [i,seconds] of [5,7,9,12].entries()){
    const {s,h,add,cast,at}=setup()
    const t=add(500)
    const invalid=[add(501,{team:1}),add(502,{hp:0}),add(503,{kind:'base'}),
      add(504,{mechanical:true}),add(505,{invulnerable:true}),add(1001)]
    const members=[t,add(530,{kind:'creep'}),add(470),add(545),h]
    s.units.reverse()
    cast('A064',i+1,t)
    const ids=members.slice(0,i+2).map(u=>u.id)
    for(const u of members.slice(0,i+2)){
      assert.deepEqual(u.link25,{ids,source:h.id,until:7+seconds,fraction:[.2,.3,.4,.5][i]})
      assert.equal(u.shield,undefined)
    }
    for(const u of [...members.slice(i+2),...invalid])assert.equal(u.link25,undefined)
    at(7+seconds)
    for(const u of s.units)assert.equal(u.link25,undefined)
    cast('A064',i+1,t)
    clear25(t)
    assert.equal(t.link25,undefined)
  }
})
test('Mana Shield can be toggled after saving, has no fixed duration and needs mana',()=>{
  for(const id of ['ANms','A08U'])for(const r of [1,2,3,4]){
    const {h,cast,at}=setup()
    cast(id,r)
    at(300)
    assert.equal(h.absorption,.5+.5*r)
    assert.ok(JSON.parse(JSON.stringify(h)).shellUntil>300)
    cast(id,r)
    assert.equal(h.shellUntil,undefined)
    h.mp=0
    cast(id,r)
    assert.equal(h.shellUntil,undefined)
  }
})
