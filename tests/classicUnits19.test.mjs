import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame,step } from '../public/sim.js'
import { classicDamageFactor,applyClassicUnit,applyClassicHandicap,eventDeath } from '../public/events19.js'
import { unitRows,defenses } from '../public/classicUnits19.js'
import { codes } from '../public/assets/models/index.js'
import { classicLoot } from '../public/classicLoot19.js'

const battle=(size=1)=>createGame({rules:'classic',size,seed:19})
const tower=u=>u.kind==='tower'&&!u.spawner
const advance=(s,time)=>{
  s.time=time-.05
  s.nextIncome=time
  const start=s.uid
  step(s,.05)
  return s.units.filter(u=>u.id>start)
}

test('Classic keeps the original 59 armed towers per faction and four protected barracks at every size',()=>{
  for(const size of [1,2,3,5]){
    const s=battle(size)
    assert.equal(s.units.filter(tower).length,118)
    assert.equal(s.units.filter(u=>u.spawner&&u.invulnerable&&u.maxHp===2500).length,4)
    assert.ok(s.units.every(u=>codes.has(u.code)&&classicLoot[u.mapCode]))
    for(const team of [0,1]){
      const army=s.units.filter(u=>u.team===team)
      assert.equal(army.filter(tower).length,59)
      const base=army.find(u=>u.kind==='base')
      assert.deepEqual([base.hp,base.armor,base.range,base.cooldown,base.attackType],[15000,40,800,.8,'chaos'])
      const guard=army.find(u=>u.mapCode===(team?'owtw':'hgtw'))
      assert.deepEqual([guard.hp,guard.armor,guard.range,guard.damage,guard.cooldown],[600,5,700,33,.9])
      guard.hp=100
      guard.attackAt=2
      step(s,1)
      assert.equal(guard.hp,103)
    }
    for(const [team,code,x,y] of defenses)
      assert.ok(s.units.some(u=>u.team===team&&u.mapCode===code&&u.x===x&&u.y===y))
  }
  assert.equal(createGame({rules:'random'}).units.filter(tower).length,12)
})

test('Classic armor matrix uses the map override over TFT Custom_V1',()=>{
  const hero={kind:'hero'},fort={kind:'tower'}
  assert.equal(classicDamageFactor(hero,fort),.5)
  assert.equal(classicDamageFactor(hero,{armorType:'medium'}),1.5)
  assert.equal(classicDamageFactor({attackType:'normal'},hero),.9)
  assert.equal(classicDamageFactor({attackType:'siege'},hero),.25)
  assert.equal(classicDamageFactor({attackType:'siege'},fort),1.5)
  assert.equal(classicDamageFactor(hero,hero,true),.75)
  assert.equal(classicDamageFactor(hero,{judge:true},true),0)
})

test('Map rows include both inherited and custom weapons and distinct ranged captains',()=>{
  const s=battle()
  const first=advance(s,15)
  assert.equal(first.length,12)
  for(const u of first){
    assert.equal(u.maxHp,800)
    assert.equal(u.range,u.team?100:500)
    assert.equal(u.speed,u.team?230:220)
  }
  const regular=advance(s,60)
  assert.equal(regular.length,26)
  const hp=code=>regular.find(u=>u.mapCode===code).hp
  assert.deepEqual(['hfoo','ugho','h005','u002'].map(hp),[420,420,620,600])
  advance(s,70)
  const archers=advance(s,80)
  for(const [code,hp,range,cd] of [['e001',440,500,1.2],['o003',550,450,1.6]]){
    const captain=archers.find(u=>u.mapCode===code)
    assert.deepEqual([captain.maxHp,captain.range,captain.cooldown],[hp,range,cd])
  }
  for(const [id,row] of Object.entries(unitRows)){
    assert.ok(classicLoot[id],id)
    assert.ok(row.slice(0,10).every(Number.isFinite),id)
  }
})

test('Flags and timed tithe add to the base HP, affecting current and future soldiers equally',()=>{
  const s=battle()
  const fort=s.units.find(u=>u.kind==='base'&&u.team===0)
  fort.hp=7500
  const dead=s.units.find(tower)
  dead.hp=0
  s.flagCount[0]=1
  applyClassicHandicap(s,0)
  assert.equal(fort.hp,9750)
  assert.equal(dead.hp,0)
  const first=advance(s,15)
  assert.equal(first.find(u=>u.team===0).maxHp,1040)
  assert.equal(first.find(u=>u.team===1).maxHp,800)
  const unit=applyClassicUnit(s,{kind:'creep',team:0},'hfoo')
  s.units.push({...unit,id:++s.uid,x:0,y:-1952,mode:'stop'})
  const soldier=s.units.at(-1)
  const hire=applyClassicUnit(s,{kind:'creep',team:0,owner:123},'u00H')
  assert.equal(hire.maxHp,550)
  assert.equal(hire.acquisition,1200)
  s.nextWave=1e6
  advance(s,855)
  assert.equal(soldier.dice,4)
  advance(s,1805)
  assert.equal(fort.maxHp,24000)
  assert.equal(soldier.maxHp,672)
  const future=applyClassicUnit(s,{kind:'creep',team:0},'hfoo')
  assert.equal(soldier.dice,future.dice)
  assert.equal(soldier.maxHp,future.maxHp)
})

test('Judge is temporary, immune to spells, and has no independent team payout',()=>{
  const s=battle()
  s.phase=11
  s.nextWave=1e6
  const [judge]=advance(s,2177)
  assert.deepEqual([judge.maxHp,judge.armor,judge.range,judge.cooldown],[40000,80,300,1.2])
  assert.equal(judge.magicUntil,2537)
  const unit=applyClassicUnit(s,{id:++s.uid,kind:'creep',team:0,x:judge.x+450,y:judge.y,mode:'stop'},'nrel')
  s.units.push(unit)
  advance(s,2182)
  assert.equal(unit.hp,500)
  advance(s,2183)
  assert.ok(unit.root>9)
  assert.equal(unit.hp,451)
  const hero={kind:'hero',team:0,gold:0,wood:0}
  const board={...s,units:[hero]}
  eventDeath(board,judge,hero,{emit(){}})
  assert.equal(hero.gold+hero.wood,0)
  advance(s,2537)
  assert.equal(s.judgeId,0)
})

test('Sky Tear affects distant structures with the original half-strength star damage',()=>{
  const s=battle()
  s.phase=13
  s.nextWave=1e6
  advance(s,2600)
  advance(s,2610)
  for(const base of s.units.filter(u=>u.kind==='base'))assert.equal(base.hp,14750)
})
