import test from 'node:test'
import assert from 'node:assert/strict'
import {HEROES} from '../public/data.js'
import {createGame,step,command,migrateGame} from '../public/sim.js'
import {packs42,summonUnits42} from '../public/summonData42.js'
import {classicSkill} from '../public/classicSkill19.js'
import {skillMetrics} from '../public/skillMetrics.js'
import {rollDamage} from '../public/heroStats19.js'
import {classicKill} from '../public/classicEconomy19.js'
import {hit39,power39} from '../public/creepSkills39.js'
const copy=s=>JSON.parse(JSON.stringify(s))
function cast(id='AHwe',rank=1,rules='classic',boost=true){
  const def=HEROES.find(h=>h.skills.some(a=>a.id===id))
  const slot=5*def.team
  const index=def.skills.findIndex(a=>a.id===id)
  const s=createGame({rules,size:1,seed:114,slots:[{id:slot,team:def.team,hero:def.id}]})
  const h=s.units.find(u=>u.slot===slot)
  h.mode='stop'
  if(boost)Object.assign(h,{maxHp:8999,hp:8999,damage:999,mp:2000,maxMp:2000,level:20})
  h.skillLevels[index]=rank
  const mp=h.mp
  assert.equal(command(s,slot,{type:'cast',index}),undefined,id+' rank '+rank)
  const pack=s.units.filter(u=>u.owner===h.id)
  return {s,h,index,pack,mp,d:def.skills[index]}
}

test('42 AHwe uses executable hwat/hwt2/hwt3 data, including level 1 without tomes',()=>{
  const expected=[['hwat',500,32,40,400],['hwt2',700,42,50,500],['hwt3',1000,47,55,550],['hwt3',1000,47,55,550]]
  for(const [i,[code,hp,min,max,range]] of expected.entries())for(const boost of i===0?[false,true]:[true]){
    const {s,h,d,index,mp,pack}=cast('AHwe',i+1,'classic',boost)
    assert.deepEqual([pack.length,mp-h.mp,h.cd[index]],[i===3?2:1,125,20])
    const view=skillMetrics(d,h,i+1,s)
    assert.deepEqual(view.map(r=>r[1]),[String(pack.length),String(hp),min+'–'+max,'60 s'])
    for(const u of pack){
      assert.deepEqual([u.mapCode,u.hp,u.maxHp,u.range,u.expires,u.cooldown,u.dice,u.sides],[code,hp,hp,range,60,1.5,2,5])
      const values=Array.from({length:500},(_,j)=>{u.swings=j+1;return rollDamage(s,u,u)})
      assert.deepEqual([Math.min(...values),Math.max(...values)],[min,max])
    }
  }
})
test('42 all extracted summons use individual Classic profiles and resume from JSON',()=>{
  let ranks=0
  assert.equal(Object.keys(packs42).length,21)
  assert.equal(Object.keys(summonUnits42).length,44)
  for(const [id,entries] of Object.entries(packs42))for(const [i,[code,count,life,cost,cd]] of entries.entries()){
    const {s,h,d,index,mp,pack}=cast(id,i+1)
    assert.deepEqual([pack.length,mp-h.mp,h.cd[index]],[count,cost,cd],id+' rank '+(i+1))
    assert.equal(classicSkill(s,d,i+1).summonCode42,code)
    const [hp,armor,speed,,base,dice,sides,range,period]=summonUnits42[code].combat
    for(const u of pack){
      assert.deepEqual([u.troop39,u.hp,u.armor,u.speed,u.damage,u.range,u.cooldown,u.expires],
        [code,hp,armor,speed,base+dice*(sides+1)/2,range,period,life])
      assert.ok(!u.illusion)
      assert.equal(u.mode,speed?'lane':'guard')
    }
    s.units=[h,...pack]
    const clone=copy(s)
    step(s,.3);step(clone,.3)
    assert.deepEqual(copy(s),clone,id)
    ranks++
  }
  assert.equal(ranks,82)
})
test('42 classic summons survive their caster and disappear on their deadline with no bounty',()=>{
  const {s,h,pack:[u]}=cast()
  const gold=h.gold
  Object.assign(h,{hp:0,respawn:90})
  u.mode='stop'
  s.units=[h,u]
  s.nextWave=100
  step(s,59.95)
  assert.ok(s.units.includes(u))
  const clone=copy(s)
  step(s,.05);step(clone,.05)
  assert.equal(s.units.includes(u),false)
  assert.equal(h.gold,gold)
  assert.deepEqual(copy(s),clone)
})
test('42 Ice Orb adds 10 damage, chills primary for one second, splash fractions only hit ground enemies',()=>{
  const {s,pack:[u]}=cast()
  const t=(id,x,props={})=>({kind:'creep',team:1,id,x,y:0,hp:1000,...props})
  const v=t(901,0,{kind:'hero'})
  s.units=[v,t(902,25),t(903,50),t(904,75),t(905,76),t(906,5,{team:0}),t(907,5,{flying:true}),t(908,5,{kind:'tower'})]
  const api={physical:(_,b,n)=>{b.hp-=n},proc:()=>false}
  assert.equal(power39(s,u,v,32,null,api),42)
  hit39(s,u,v,44,40,null,api)
  assert.deepEqual([v.slow,v.moveSlow,v.attackSlow],[1,.4,.25])
  assert.deepEqual(s.units.map(b=>b.hp),[1000,956,978,989,1000,1000,1000,1000])
  assert.ok(!s.units[1].slow)
})
test('42 Ice Elemental fires at its own damage point with 1300 missile speed and keeps its frost orb after expiration',()=>{
  const {s,pack:[u]}=cast()
  const victim={kind:'creep',team:1,id:900,x:260,y:-1952,mode:'stop',hp:1000,maxHp:1000,armor:0,armorType:'large'}
  Object.assign(u,{x:0,y:-1952,mode:'guard',facing:0,expires:.5})
  s.units=[u,victim]
  step(s,.4)
  assert.equal(u.windup.releaseAt,.45)
  step(s,.05)
  assert.equal(s.projectiles[0].speed,1300)
  step(s,.15)
  assert.ok(!s.units.includes(u))
  assert.equal(victim.hp,1000)
  step(s,.05)
  assert.ok(victim.hp<1000&&victim.slow>0)
})
test('42 killing a summon uses its own bounty, keeps the attacker’s creep count and does not pay lumber',()=>{
  const {s,pack:[u]}=cast()
  const p={kind:'hero',team:1,hp:1000,x:u.x,y:u.y,gold:0,wood:0,farm:0,earned:0,level:1}
  let xp=0
  classicKill(s,u,p,p,[p],(_s,_h,n)=>xp+=n,()=>{})
  assert.ok(p.gold>=32&&p.gold<=46)
  assert.equal(xp,42.5)
  assert.equal(p.farm+p.wood,0)
})
test('42 early waves and regulars survive old deadlines, ordinary death cleanup still works',()=>{
  const s=createGame({rules:'classic',seed:9})
  s.time=14.95
  step(s,.05)
  const early=s.units.filter(u=>u.special)
  assert.equal(early.length,12)
  assert.ok(early.every(u=>u.expires==null))
  s.time=59.95
  step(s,.05)
  const regular=s.units.filter(u=>u.regular)
  assert.equal(regular.length,26)
  assert.ok(regular.every(u=>u.expires==null))
  const picked=[early[0],regular[0]]
  s.units=picked
  s.nextWave=500
  for(const u of picked)Object.assign(u,{mode:'stop',hp:100})
  s.time=220.95
  step(s,.05)
  assert.equal(s.units.length,2)
  Object.assign(regular[0],{hp:0,removeAt:s.time+.5})
  step(s,.5)
  assert.deepEqual(s.units,[early[0]])
})
test('42 migrating V40 removes only the former Classic wave deadline, other modes keep legacy timers',()=>{
  const {s,pack:[u]}=cast()
  step(s,15)
  const early=s.units.find(v=>v.special)
  early.expires=150
  migrateGame(s)
  assert.equal(early.expires,undefined)
  assert.equal(u.expires,60)
  const old=cast('AHwe',1,'fast')
  assert.equal(old.pack[0].expires,19)
  step(old.s,4)
  const first=old.s.units.find(v=>v.special)
  assert.ok(first?.expires>old.s.time)
})
