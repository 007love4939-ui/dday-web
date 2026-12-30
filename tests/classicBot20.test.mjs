import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, step } from '../public/sim.js'
import { think } from '../public/bot.js'
import { HEROES } from '../public/data.js'
import { classicSkill } from '../public/classicSkill19.js'
import { burstDamage, forecast, covers } from '../public/tacticsBot20.js'

function battle(code,enemy='Uear'){
  const s=createGame({rules:'classic',size:1,seed:189,slots:[
    {id:0,team:0,bot:true,hero:code,level:4},{id:5,team:1,hero:enemy}
  ]})
  s.time=600
  s.units=s.units.filter(u=>u.kind==='hero')
  const [h,v]=s.units
  for(const u of s.units)Object.assign(u,{x:u===h?0:150,y:-1952,hp:1800,maxHp:1800,level:10,
    points:0,mp:1500,maxMp:1500,aiShopAt:999,skillLevels:[3,3,3,1],attackAt:0,castAt:0})
  return {s,h,v,def:HEROES.find(d=>d.id===h.code)}
}
function commands(s,h,view){
  const out=[]
  think(s,h,a=>{out.push(a)},lane=>{out.push({type:'lane',lane})},view)
  return out
}
const cast=a=>a.type==='cast'
const attack=a=>a.type==='attack'

test('A Pandaren opens with Haze and follows with Breath to extend its burn',()=>{
  const {s,h,v}=battle('Npbm')
  assert.equal(commands(s,h).find(cast)?.index,1)
  v.hazeUntil=s.time+6
  h.cd[1]=5
  s.time+=.5
  assert.equal(commands(s,h).find(cast)?.index,0)
  assert.equal(s.botStats.combo,1)
})

test('A second disabler respects a friendly bolt in flight and its target life',()=>{
  const {s,h,v}=battle('Hmkg')
  const friend={...h,id:++s.uid,slot:1}
  s.units.push(friend)
  s.bolts=[{source:friend.id,target:v.id,seconds:2,at:s.time+.4,deaths:v.deaths}]
  assert.notEqual(commands(s,h).find(cast)?.index,1)
  v.deaths++
  assert.equal(commands(s,h).find(cast)?.index,1)
  v.magicUntil=s.time+1
  assert.ok(!commands(s,h).some(a=>cast(a)&&[0,1].includes(a.index)))
})

test('A finisher budgets two learned ranks, current mana, shields and immunity',()=>{
  const {s,h,v,def}=battle('Hmkg')
  const [a,b]=def.skills.map(d=>classicSkill(s,d,3))
  const combined=burstDamage(s,h,v,a,3)+burstDamage(s,h,v,b,3)
  h.attackAt=s.time+5
  h.mp=a.cost+b.cost
  v.hp=combined-1
  v.hpRegen=0
  assert.equal(forecast(s,h,def,v,150),true)
  h.mp--
  assert.equal(forecast(s,h,def,v,150),false)
  h.mp++
  v.shield=20
  assert.equal(forecast(s,h,def,v,150),false)
  v.shield=0
  v.magicUntil=s.time+2
  assert.equal(forecast(s,h,def,v,150),false)
})

test('Line, cone and radial skill aiming agree with the combat shapes',()=>{
  const h={x:0,y:0},p={x:600,y:0}
  assert.ok(covers({type:'impale'},h,p,{x:210,y:140}))
  assert.ok(!covers({type:'impale'},h,p,{x:610,y:170}))
  assert.ok(covers({type:'breath'},h,p,{x:610,y:170}))
  assert.ok(!covers({type:'nova',radius:100},h,p,{x:610,y:170}))
})

test('A healer closes the remaining gap to a wounded ally, then saves them',()=>{
  const {s,h,v}=battle('H00S')
  const ally={...h,id:++s.uid,x:-872,hp:320,slot:1}
  s.units.push(ally)
  v.target=ally.id
  const help=commands(s,h)
  assert.equal(help.find(a=>a.type==='move')?.x,ally.x)
  assert.equal(h.tactic,'rescue')
  ally.x=-600
  assert.equal(commands(s,h).find(cast)?.target,ally.id)
  assert.equal(s.botStats.save,1)
})

test('An optional visibility view hides enemies from the picker and team plan',()=>{
  const {s,h,v}=battle('Hmkg')
  v.hp=1
  const actions=commands(s,h,{units:[h]})
  assert.ok(!actions.some(a=>a.target===v.id || cast(a)))
  assert.ok(!s.aiTeams[0].focus)
  assert.ok(commands(s,h).some(a=>a.target===v.id))
})

test('A solo hero bypasses a durable fountain defender to reach a vulnerable keep',()=>{
  const {s,h,v}=battle('O00K','Otch')
  Object.assign(h,{x:3300,y:-2060,maxHp:3400,hp:3400,level:22,damage:230})
  Object.assign(v,{x:3850,y:-2080,target:h.id})
  const keep={kind:'base',team:1,id:++s.uid,x:4736,y:-2112,range:800,damage:156,hp:30000,maxHp:37000,lane:1}
  s.units.push(keep)
  assert.equal(commands(s,h).find(attack)?.target,keep.id)
  keep.invulnerable=true
  assert.notEqual(commands(s,h).find(attack)?.target,keep.id)
})

test('An isolated wave can call a healthy solo pusher and a castle threat supersedes it',()=>{
  const {s,h,v}=battle('Hmkg')
  v.hp=0
  const tower={kind:'tower',team:1,id:++s.uid,x:2600,y:0,lane:0,damage:50,hp:320,maxHp:600,range:700}
  s.units.push(tower)
  for(const x of [2070,2100])s.units.push({kind:'creep',team:0,id:++s.uid,x,y:0,lane:0,hp:500,maxHp:500})
  commands(s,h)
  assert.equal(s.aiTeams[0].jobs[h.id]?.to,tower.id)
  s.time+=2
  s.units.push({kind:'creep',team:1,id:++s.uid,x:-4150,y:-1920,lane:1,hp:400,maxHp:500})
  commands(s,h)
  assert.equal(s.aiTeams[0].jobs[h.id]?.type,'defend')
})

test('Tactical plans and decisions reproduce after a plain JSON restore',()=>{
  const {s,h,v}=battle('Npbm')
  h.thinkAt=s.time
  s.nextWave=s.nextRegular=s.nextPulse=s.nextIncome=1e6
  v.mode='stop'
  step(s,.15)
  const copy=JSON.parse(JSON.stringify(s))
  step(s,1.35)
  step(copy,1.35)
  assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(copy)))
})

test('The default solo pairing learns a farm and control spell before an aura',()=>{
  const s=createGame({rules:'classic',seed:189,size:1,slots:[
    {id:0,team:0,bot:true,hero:'O00K'},{id:5,team:1,bot:true,hero:'Otch'}
  ]})
  const [a,b]=s.units.filter(u=>u.kind==='hero')
  assert.deepEqual(a.skillLevels,[0,1,0,0])
  assert.deepEqual(b.skillLevels,[1,0,0,0])
  for(const h of [a,b])Object.assign(h,{points:1,level:2,thinkAt:0})
  step(s,.05)
  assert.deepEqual(a.skillLevels,[1,1,0,0])
  assert.deepEqual(b.skillLevels,[1,0,1,0])
})

test('Sustained solo siege damages the keep through actual combat without a time trigger',()=>{
  const {s,h,v}=battle('O00K','Otch')
  Object.assign(h,{x:3300,y:-2060,maxHp:3400,hp:3400,level:22,damage:230,thinkAt:0})
  Object.assign(v,{x:3850,y:-2080,mode:'stop'})
  const other=createGame({size:1,rules:'classic',seed:189})
  const keep=other.units.find(t=>t.kind==='base' && t.team===1)
  keep.id=++s.uid
  s.units.push(keep)
  s.nextWave=s.nextRegular=s.nextPulse=s.nextIncome=1e6
  const initial=keep.hp
  step(s,7)
  assert.ok(keep.hp<initial)
  assert.equal(s.winner,null)
})
