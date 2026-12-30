import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { createGame, step, command } from '../public/sim.js'
import { learning, migrateSkills, pointBudget } from '../public/learningRules.js'
import { skillMetrics } from '../public/skillMetrics.js'

function setup(hero=HEROES[0],level=1,bot=false,rules='custom'){
  const id=hero.team*5
  const s=createGame({seed:78,size:1,rules,settings:{level},slots:[{team:hero.team,id,hero:hero.id,bot}]})
  const h=s.units.find(x=>x.kind==='hero')
  return {s,h,learn:(index,expectedRank)=>command(s,id,{type:'upgrade',index,expectedRank})}
}

test('All 78 players can inspect without learning, have exactly three first choices and obey rank gates',()=>{
  const counts=[0,0,0,0]
  for(const hero of HEROES){
    const {s,h,learn}=setup(hero)
    assert.equal(h.level,1)
    assert.deepEqual(h.skillLevels,[0,0,0,0])
    assert.equal(h.attributeRank,0)
    assert.equal(h.points,1)
    const before=structuredClone(s)
    const max=learning(h,3).max
    counts[max-1]++
    for(let i=0;i<5;i++){
      const info=learning(h,i)
      const levels=i===4?[4,6,8,10,12,14,16,18,20,22]:i===3?[6,11,16,21].slice(0,max):hero.skills[i].id==='A07Q'?[1,4,7,10]:[1,3,5,7]
      assert.deepEqual(info.levels,levels)
      assert.equal(info.can,i<3)
      if(i>=3)assert.ok(learn(i))
      if(i<4){
        assert.ok(command(s,h.slot,{type:'cast',index:i}))
        const d=hero.skills[i]
        let labels
        for(let rank=1;rank<=info.max;rank++){
          const values=skillMetrics(d,h,rank)
          assert.ok(values.length>0 && values.length<=4,d.id)
          assert.doesNotMatch(JSON.stringify(values),/NaN|Infinity|undefined|null/,d.id)
          labels??=values.map(x=>x[0])
          assert.deepEqual(values.map(x=>x[0]),labels,d.id)
        }
      }
      const full=setup(hero,100)
      assert.equal(full.h.points,22+max)
      for(const [rank,level] of levels.entries()){
        full.h.level=level-1
        assert.ok(full.learn(i,rank))
        full.h.level=level
        const points=full.h.points
        assert.equal(full.learn(i,rank),undefined)
        assert.equal(learning(full.h,i).rank,rank+1)
        assert.equal(full.h.points,points-1)
      }
      assert.ok(full.learn(i))
      assert.equal(learning(full.h,i).need,null)
    }
    assert.deepEqual(s,before)
    assert.equal(learn(2),undefined)
    assert.equal(h.points,0)
    assert.ok(learn(0))
    assert.deepEqual(h.skillLevels,[0,0,1,0])
  }
  assert.deepEqual(counts,[1,36,38,3])
})
test('Banked points, attribute gains, duplicate commands and training level-up',()=>{
  const {s,h,learn}=setup(HEROES[0],1,false,'training')
  const raise=()=>command(s,h.slot,{type:'training',option:'level'})
  assert.equal(raise(),undefined)
  assert.equal(h.points,6)
  const before=structuredClone(h)
  assert.equal(learn(4,0),undefined)
  assert.ok(learn(4,0))
  assert.equal(h.points,5)
  for(const [key,extra] of Object.entries({str:3,int:3,agi:3,maxHp:75,maxMp:45,damage:3}))assert.equal(h[key],before[key]+extra,key)
  assert.equal(learn(3,0),undefined)
  assert.equal(h.points,4)
  assert.equal(raise(),undefined)
  assert.equal(h.level,11)
  assert.equal(h.points,9)
  const fresh=setup(HEROES[0],11).h
  assert.equal(h.maxHp,fresh.maxHp+75)
  assert.equal(h.maxMp,fresh.maxMp+45)
  assert.equal(learn(3,1),undefined)
  assert.ok(learn(3,2))
  for(let i=0;i<18;i++)raise()
  assert.equal(h.level,100)
  assert.equal(h.points,pointBudget(h)-3)
})
test('Only bots spend automatically, even after a player enables auto attack',()=>{
  const {s,h}=setup()
  command(s,h.slot,{type:'auto'})
  for(let i=0;i<10;i++)step(s,.05)
  assert.equal(h.points,1)
  assert.deepEqual(h.skillLevels,[0,0,0,0])
  for(const hero of HEROES){
    const b=setup(hero,1,true).h
    assert.equal(b.points,0)
    assert.equal(b.skillLevels.reduce((a,v)=>a+v),1)
    const maxed=setup(hero,100,true).h
    assert.equal(maxed.points,0)
    assert.equal(maxed.attributeRank,10)
  }
})
test('Old solo saves recover unspent points once, including switched Cairne slots',()=>{
  const {s,h}=setup()
  delete h.attributeRank
  h.skillLevels=[1,1,1,0]
  h.points=0
  migrateSkills(s)
  assert.deepEqual(h.skillLevels,[0,0,0,0])
  assert.equal(h.points,1)
  const old=setup(HEROES.find(d=>d.id==='Otch'),11)
  delete old.h.attributeRank
  old.h.skillLevels=[2,1,2,3]
  old.h.cd=[0,0,50,7]
  migrateSkills(old.s)
  assert.deepEqual(old.h.skillLevels,[2,1,3,2])
  assert.deepEqual(old.h.cd,[0,0,7,50])
  assert.equal(old.h.points,3)
  assert.equal(old.learn(4),undefined)
  const saved=structuredClone(old.s)
  assert.deepEqual(migrateSkills(old.s),saved)
})
