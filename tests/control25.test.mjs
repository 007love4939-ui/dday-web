import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { prepareHeroes, afterSpell, abilityTick } from '../public/abilities.js'
import { classicSkill } from '../public/classicSkill19.js'
import { applyControlRank25 } from '../public/classicControl25.js'

prepareHeroes(HEROES)
const skills=new Map(HEROES.flatMap(h=>h.skills.map(d=>[d.id,d])))
const classic={rules:'classic'}
const rank=(id,r)=>classicSkill(classic,skills.get(id),r)
const column=(id,field,count=4)=>Array.from({length:count},(_,i)=>rank(id,i+1)[field])

test('Impale uses the inherited first hero rank, with separate damage for Diabolist',()=>{
  for(const id of ['A011','A09D','AUim']){
    for(const field of ['heroDuration','unitDuration'])assert.deepEqual(column(id,field),[1,1.5,2,2.5],id)
    assert.deepEqual(column(id,'fixedDamage'),id==='A09D'?[150,200,250,300]:[100,150,200,250],id)
  }
  assert.deepEqual(column('A011','waveDistance'),[300,350,300,450])
  assert.equal(rank('A02G',3).unitDuration,5)
})
test('Bash reads AHbh.HeroDur and Dur separately, preserving Muradin overrides',()=>{
  for(const id of ['A087','A05A','A00L']){
    assert.deepEqual(column(id,'heroDuration'),[1,1,1,1])
    assert.deepEqual(column(id,'unitDuration'),[2,2,2,2])
  }
  assert.deepEqual(column('A00L','chance'),[15,20,25,30])
  assert.deepEqual(column('A05A','chance'),[10,12,15,20])
  assert.deepEqual(column('A05A','fixedDamage'),[30,40,50,60])
  for(const key of ['heroDuration','unitDuration'])assert.deepEqual(column('A081',key),[.25,.5,.75,1])
})
test('Frost fields separate damage, both slows and unit-specific durations',()=>{
  for(const [id,hero,creep,bonus] of [['AHca',1,6,10],['ANfa',1.5,5,15]]){
    for(const key of ['attackSlow','moveSlow'])assert.deepEqual(column(id,key),[.3,.5,.7,.75])
    assert.deepEqual(column(id,'fixedDamage'),[bonus,20,30,40])
    assert.deepEqual(column(id,'range'),[700,700,700,700])
    assert.deepEqual(column(id,'heroDuration'),Array(4).fill(hero))
    assert.deepEqual(column(id,'unitDuration'),Array(4).fill(creep))
  }
  assert.deepEqual(column('AUfn','heroDuration'),[2,4,6,8])
  assert.deepEqual(column('AUfn','unitDuration'),[2,4,6,8])
  const nova=rank('AUfn',4)
  assert.deepEqual([nova.moveSlow,nova.attackSlow,nova.fixedDamage,nova.splashDamage],[.4,.25,450,250])
  for(const id of ['A099','A02E'])assert.deepEqual(column(id,'heroDuration'),[4,6,8,10])
  assert.deepEqual(column('A02L','heroDuration',3),[.1,.1,.1])
})
test('Haze, Thunder Clap and Cripple expose independent penalties and durations',()=>{
  for(const [id,hero,unit] of [['ANdh',5,12],['AHtc',3,5]]){
    assert.deepEqual(column(id,'heroDuration'),Array(4).fill(hero))
    assert.deepEqual(column(id,'unitDuration'),Array(4).fill(unit))
  }
  assert.deepEqual(column('ANdh','moveSlow'),[.2,.3,.4,.5])
  assert.deepEqual(column('ANdh','attackSlow'),[0,0,0,0])
  assert.deepEqual(column('AHtc','radius'),[250,300,350,400])
  assert.deepEqual(column('A02K','damagePenalty'),[.15,.25,.35,.45])
  for(const r of [1,2]){
    const d=rank('A07V',r)
    assert.deepEqual([d.moveSlow,d.attackSlow,d.damagePenalty,d.missingHealth],[1,1,1,.2*r])
    assert.deepEqual([d.heroDuration,d.unitDuration],r===1?[10,10]:[15,15])
  }
})
test('Shadow Strike previews whole pulses, not fractional one-second hits',()=>{
  assert.deepEqual(column('AEsh','fixedDamage'),[75,150,225,300])
  assert.deepEqual(column('AEsh','tickDamage'),[10,30,45,60])
  const poison=rank('AEsh',4)
  assert.deepEqual([poison.interval,poison.ticks,poison.damagePerSecond,poison.heroDuration],[3,5,20,15.1])
  assert.deepEqual([poison.moveSlow,poison.attackSlow],[.5,0])
  assert.deepEqual(column('A007','ticks'),[1,1,2,4])
  assert.deepEqual(column('A007','tickDamage'),[5,5,5,5])
})
test('Hex variants and Roots preserve distinct durations for regular units',()=>{
  for(const id of ['A071','AOhx','A07C']){
    assert.deepEqual(column(id,'heroDuration'),[3,4,5,6])
    assert.deepEqual(column(id,'unitDuration'),id==='A071'?[6,8,10,12]:[3,4,5,6])
  }
  assert.deepEqual(column('A071','fixedDamage'),[50,100,150,200])
  assert.deepEqual(column('A004','heroDuration'),[3,4,5,7])
  assert.deepEqual(column('A004','unitDuration'),[9,12,15,21])
  assert.deepEqual(column('A05I','heroDuration'),[3,4,5,6])
  assert.deepEqual(column('A07E','heroDuration'),[5,5,5,5])
  assert.deepEqual(column('A07E','unitDuration'),[7,7,7,7])
  assert.deepEqual(column('ANsi','heroDuration'),[8,10,12,14])
  assert.deepEqual(column('ANsi','radius'),[200,275,350,425])
})
test('Trapper separates pull, scroll lock and damage duration',()=>{
  assert.deepEqual(column('A02U','heroDuration',3),[5,6,7])
  assert.deepEqual(column('A02U','unitDuration',3),[10,12,14])
  assert.deepEqual(column('A02U','damagePerSecond',3),[110,130,150])
  const d=rank('A02U',3)
  assert.deepEqual([d.pullDelay,d.scrollLock,d.fixedDamage],[2.5,3.25,0])
})
test('A zero map override survives inheritance and Classic previews stay isolated',()=>{
  const d={id:'AHca',levelData:{Hca2:[0],Hca3:[.1],ahdu:[0],adur:[1]}}
  applyControlRank25(d,1)
  assert.deepEqual([d.moveSlow,d.attackSlow,d.heroDuration,d.unitDuration],[0,.1,0,1])
  for(const id of ['AHca','ANfa','AUfn','AHtc','A071','A087','A02U','AEsh','A07V']){
    const base=skills.get(id)
    const rows=rank(id,1).metrics25
    assert.ok(rows.length>0&&rows.length<=4,id)
    assert.ok(rows.every(([label,value])=>label&&typeof value==='string'&&!/NaN|undefined|Infinity/.test(value)),id)
    assert.equal(classicSkill({rules:'fast'},base,1),base)
    assert.equal(base.metrics25,undefined)
  }
})

test('Shadow Strike pulses on the three-second clock and stops on the next life',()=>{
  for(const respawn of [true,false]){
    const h={team:0,id:1,hp:1000,kind:'hero',x:0,y:0}
    const v={team:1,id:2,hp:1000,kind:'hero',x:100,y:0}
    const s={rules:'classic',time:0,units:[h,v]}
    const api={damage:(_,u,n)=>u.hp-=n}
    afterSpell(s,h,rank('AEsh',4),4,v,v,api)
    assert.deepEqual([v.hp,v.moveSlow,v.attackSlow],[700,.5,0])
    for(s.time=1;s.time<=18;s.time++){
      if(respawn&&s.time===4)v.deaths=1
      abilityTick(s,h,1,api)
      const pulses=Math.min(respawn?1:5,Math.floor(s.time/3))
      assert.equal(v.hp,700-60*pulses)
    }
  }
})
