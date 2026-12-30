import {test} from 'node:test'
import assert from 'node:assert/strict'
import { HEROES,ITEMS } from '../public/data.js'
import { command, createGame, migrateGame, step } from '../public/sim.js'
import { damageRange, heroStats, rollDamage, classicRate, MAX_HERO_LEVEL, xpToNext } from '../public/heroStats19.js'
import { levelStats } from '../public/abilities.js'
import { attributes } from '../public/abilityData.js'
import { combat } from '../public/heroData19.js'

const setup=(level=1,d=HEROES[0],rules='custom')=>{
  const s=createGame({rules,size:1,settings:{level},slots:[{team:d.team,id:5*d.team,hero:d.id}]})
  return {s,h:s.units.find(u=>u.kind==='hero')}
}
test('JDay 19.9b level 1, 2, 10 and 100 match independent Mountain King values',()=>{
  const d=HEROES.find(x=>x.id==='Hmkg')
  assert.equal(MAX_HERO_LEVEL,100)
  assert.deepEqual([d.primary,d.strGain,d.agiGain,d.intGain],['str',3,1.7,1.5])
  for(const [level,...values] of [
    [1,25,16,14,725,210,1.92,33,43],
    [2,28,17,15,800,225,2.04,36,46],
    [10,52,31,27,1400,405,3.72,60,70],
    [100,322,184,162,8150,2430,22.08,330,340]
  ]){
    const {h}=setup(level,d)
    assert.deepEqual([h.str,h.agi,h.int,h.maxHp,h.maxMp,h.armor,...damageRange(d,h.damage)],values)
    assert.equal(h.hp,h.maxHp)
    assert.equal(h.mp,h.maxMp)
    assert.equal(h.level,level)
  }
  const {h}=setup(1,d,'classic')
  assert.equal(h.nextXp,200)
  assert.equal(h.hpRegen,2.25)
  assert.equal(h.mpRegen,.71)
  assert.equal(h.speed,300.16)
  assert.equal(h.attackFactor,1/1.32)
  assert.deepEqual([0,854.99,855,1754.99,1755,3000].map(classicRate),[.6,.6,.8,.8,1,1])
  assert.deepEqual([1,2,3,9,99].map(xpToNext),[200,300,400,1000,10000])
  assert.equal(setup(999).h.level,100)
  assert.equal(setup(-10).h.level,1)
})
test('All 7,800 hero levels match the extracted bases and full accumulated growth',()=>{
  assert.equal(HEROES.length,78)
  assert.equal(attributes.H002[1],22)
  assert.equal(attributes.Otch[3],14)
  assert.equal(attributes.Nbrn[2],19)
  for(const d of HEROES){
    const {h}=setup(1,d)
    const [primary,str,agi,int,sg,ag,ig]=attributes[d.id],base=combat[d.id]
    for(let i=0;i<100;i++){
      h.level=i+1
      if(i)levelStats(h,d)
      const grow=(v,g)=>v+Math.floor(i*Math.round(g*10000)/10000)
      const v={str:grow(str,sg),agi:grow(agi,ag),int:grow(int,ig)}
      const expect=[v.str,v.agi,v.int,base.baseHp+v.str*25,base.baseMp+v.int*15,
        (base.baseArmor*100-200+12*v.agi)/100,base.baseSpeed+v.agi/100,
        base.baseDamage+v[primary]+base.dice,base.baseDamage+v[primary]+base.dice*base.sides]
      const actual=[h.str,h.agi,h.int,h.maxHp,h.maxMp,h.armor,h.speed,...damageRange(d,h.damage)]
      assert.deepEqual(actual,expect,d.id+' level '+h.level)
      const preview=heroStats(d,h.level)
      for(const key of Object.keys(preview))assert.equal(h[key],preview[key],key+' '+d.id)
      const hit=rollDamage({seed:4242},{...h,swings:i+1},d)
      assert.ok(Number.isInteger(hit)&&hit>=expect[7]&&hit<=expect[8])
    }
  }
})
test('Level changes preserve missing resources, item bonuses, death and fractional armor',()=>{
  const {s,h}=setup(6)
  const d=HEROES[0],item=ITEMS.find(it=>it.hp>0&&it.armor>0)
  h.gold=h.wood=99999
  assert.equal(command(s,h.slot,{type:'buy',item:item.id}),undefined)
  h.hp-=77
  h.mp-=31
  assert.equal(command(s,h.slot,{type:'upgrade',index:4}),undefined)
  h.level=7
  levelStats(h,d)
  assert.equal(h.maxHp-h.hp,77)
  assert.equal(h.maxMp-h.mp,31)
  const next=heroStats(d,7,1)
  assert.equal(h.maxHp,next.maxHp+item.hp)
  assert.equal(h.armor,Math.round((next.armor+item.armor)*100)/100)
  assert.equal(command(s,h.slot,{type:'sell',index:0}),undefined)
  for(const k of Object.keys(next))assert.equal(h[k],next[k],k)
  h.hp=0
  h.level++
  levelStats(h,d)
  assert.equal(h.hp,0)
})
test('Old Solo saves retain XP progress, equipment, buffs and form exactly once',()=>{
  const {s,h}=setup(1)
  const item=ITEMS.find(it=>it.hp>0&&it.armor>0)
  delete h.statsVersion
  Object.assign(h,{hp:670,maxHp:1340,mp:190,maxMp:380,xp:90,nextXp:180,items:[item.id],
    form:{hp:250,range:125,armor:3,damage:15},gearHaste:2})
  migrateGame(s)
  assert.deepEqual([h.level,h.xp,h.nextXp,h.maxHp,h.maxMp,h.range],[1,100,200,725+item.hp+250,210+(item.mp||0),275])
  assert.equal(h.hp,Math.round(h.maxHp/2))
  assert.equal(h.mp,Math.round(h.maxMp/2))
  assert.equal(h.damage,38+(item.damage||0)+15)
  assert.equal(h.speed,300.16+(item.speed||0)+90)
  const before=structuredClone(s)
  assert.deepEqual(migrateGame(s),before)
  const dead=setup(1)
  delete dead.h.statsVersion
  dead.h.hp=0
  migrateGame(dead.s)
  assert.equal(dead.h.hp,0)
})
test('Random uses the classic XP rate for passive awards, retains fractions and stops at 100',()=>{
  const {s,h}=setup(1,HEROES[0],'random')
  step(s,5)
  assert.equal(h.xp,9)
  assert.equal(h.level,1)
  h.xp=199
  step(s,1)
  assert.deepEqual([h.level,h.nextXp,h.xp,h.xpFraction,h.maxHp],[2,300,0,.8,800])
  const cap=setup(99)
  cap.h.xp=9999
  step(cap.s,1)
  assert.equal(cap.h.level,100)
  const fixed=[cap.h.str,cap.h.points,cap.h.xp,cap.h.maxHp]
  step(cap.s,4)
  assert.equal(cap.h.level,100)
  assert.deepEqual([cap.h.str,cap.h.points,cap.h.xp,cap.h.maxHp],fixed)
})

test('Ordinary hero hits use the map cooldown, including agility',()=>{
  const {s,h}=setup(1)
  const enemy=s.units.find(u=>u.team===1&&u.kind==='tower')
  Object.assign(h,{x:enemy.x-125,y:enemy.y})
  assert.equal(command(s,h.slot,{type:'attack',target:enemy.id}),undefined)
  step(s,.05)
  assert.equal(h.swings,1)
  assert.ok(Math.abs(h.attackAt-s.time-2.1/1.32)<1e-12)
})
