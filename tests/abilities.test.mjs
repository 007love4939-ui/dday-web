import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { learning } from '../public/learningRules.js'
import { spells } from '../public/abilityData.js'
import { prepareHeroes, levelStats, passiveHit, defendHit, abilityTick, clearAbilities, incoming } from '../public/abilities.js'
import { createGame, command, step } from '../public/sim.js'

const at=(s,t)=>s.units.find(u=>u.kind==='hero'&&u.team===t)
function pair(light='Hmkg',dark='Uear'){
  const s=createGame({seed:45907,rules:'fast',size:1,slots:[{team:0,id:0,hero:light},{team:1,id:5,hero:dark}]})
  for(let team=0;team<2;team++){
    const u=at(s,team)
    Object.assign(u,{x:team*145,y:-1952,level:16,skillLevels:[4,4,4,3],mp:999,maxMp:999,mode:'stop'})
  }
  return s
}
const cast=(s,h,index,target)=>assert.equal(command(s,h.slot,{type:'cast',index,target:target.id,x:target.x,y:target.y}),undefined)
test('Every slot gets a matching map record, deterministic stat growth and a localized explanation',()=>{
  const before=JSON.stringify(HEROES)
  prepareHeroes(HEROES)
  assert.equal(JSON.stringify(HEROES),before)
  assert.equal(HEROES.length,78)
  assert.equal(new Set(HEROES.flatMap(h=>h.skills.map(d=>d.id))).size,263)
  assert.equal(HEROES.flatMap(h=>h.skills).length,312)
  for(const d of HEROES){
    for(const sk of d.skills){
      assert.equal(sk.levelData,spells[sk.id])
      assert.ok(sk.desc.length>=20,sk.id)
      assert.ok(sk.type&&sk.element,sk.id)
    }
    const s=pair(...(d.team?['Hmkg',d.id]:[d.id,'Uear'])),h=at(s,d.team)
    for(let level=2;level<=100;level++){
      h.level=level
      levelStats(h,d)
      assert.ok(Number.isFinite(h.str+h.agi+h.int+h.armor+h.damage+h.hp+h.mp+h.attackFactor))
    }
    assert.equal(h.str,d.str+Math.floor(d.strGain*99))
    assert.equal(h.int,d.int+Math.floor(d.intGain*99))
    assert.equal(h.agi,d.agi+Math.floor(d.agiGain*99))
  }
})
test('Passive and ongoing effects stay finite at every rank, including save/resume during a cast',()=>{
  const log={casts:0,passive:0}
  for(const def of HEROES)for(const [i,d] of def.skills.entries()){
    const s=pair(...(def.team?['Hmkg',def.id]:[def.id,'Uear']))
    const h=at(s,def.team),other=at(s,1-def.team)
    other.hp=other.maxHp=35000
    h.hp-=220
    const api={emit(){},damage(){},heal(){},snap:(x,y)=>({x,y})}
    for(let rank=1;rank<=learning(h,i).max;rank++){
      const branch=structuredClone(s),u=at(branch,def.team),v=at(branch,1-def.team)
      u.skillLevels[i]=rank
      if(d.kind==='passive'){
        abilityTick(branch,u,.05,api)
        for(let k=0;k<25;k++){
          assert.ok(Number.isFinite(passiveHit(branch,u,v,100,api)))
          assert.ok(Number.isFinite(defendHit(branch,v,u,100,api)))
        }
        if(rank===1)log.passive++
      }else{
        cast(branch,u,i,d.kind==='heal'?u:v)
        if(rank===1)log.casts++
        if(rank===1&&u.pendingSpells?.length){
          for(const unit of branch.units)unit.mode='stop'
          const snapshot=JSON.parse(JSON.stringify(branch))
          branch.time=snapshot.time=1
          step(branch,.05)
          step(snapshot,.05)
          assert.equal(JSON.stringify(branch),JSON.stringify(snapshot),d.id+' rank '+rank)
        }
      }
      for(const w of branch.units){
        assert.ok(Number.isFinite(w.x+w.y+w.hp+w.maxHp+w.damage+w.armor+w.range+w.speed),d.id)
        assert.ok(w.hp>=0&&w.hp<=w.maxHp,d.id)
        if(w.kind==='hero')assert.ok(Number.isFinite(w.mp)&&w.mp<=w.maxMp,d.id)
      }
    }
  }
  assert.equal(log.casts+log.passive,312)
  console.log(log)
})
test('A transformation reverts its own bonuses when it expires and on death',()=>{
  const s=pair(),u=at(s,0),v=at(s,1)
  const before=[u.maxHp,u.damage,u.range,u.armor]
  cast(s,u,3,v)
  assert.ok(u.form&&u.maxHp>before[0])
  assert.equal(incoming(s,v,u,150,true),0)
  u.armor+=2
  s.time=u.form.until+.1
  abilityTick(s,u,.05,{})
  assert.deepEqual([u.maxHp,u.damage,u.range,u.armor],[...before.slice(0,3),before[3]+2])
  u.cd[3]=0
  cast(s,u,3,v)
  u.hp=0
  clearAbilities(u)
  assert.equal(u.hp,0)
  assert.equal(u.maxHp,before[0])
  assert.equal(u.armor,before[3]+2)
})
test('Mirror Images belong to their source, carry its attack range, and cannot flood the battlefield',()=>{
  const s=pair('Hamg','N00N'),u=at(s,1)
  u.skillLevels[3]=1
  for(let i=0;i<8;i++){
    u.cd[3]=u.castAt=0;u.mp=u.maxMp
    cast(s,u,3,u)
    const mirrors=s.units.filter(v=>v.owner===u.id)
    assert.ok(mirrors.every(v=>v.illusion&&v.code===u.code&&v.range===u.range&&v.expires>s.time&&v.kind==='creep'))
    if(i===0)assert.equal(mirrors.length,5)
    assert.ok(mirrors.length<=14)
  }
})
test('Silence denies casts only until it expires, Mana Shield spends MP to absorb damage',()=>{
  const s=pair('Hmkg','Nbrn'),a=at(s,0),b=at(s,1)
  cast(s,b,0,a)
  assert.match(command(s,a.slot,{type:'cast',index:1,target:b.id}),/câm lặng/)
  s.time=a.silenceUntil+.1
  cast(s,a,1,b)
  assert.ok(b.stun>0)
  const s2=pair('Hmkg','N025'),c=at(s2,1)
  cast(s2,c,2,c)
  const mana=c.mp
  assert.ok(incoming(s2,at(s2,0),c,100,false)<100)
  assert.ok(c.mp<mana)
})
