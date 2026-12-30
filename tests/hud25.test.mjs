import test from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { createGame } from '../public/sim.js'
import { think } from '../public/bot.js'
import { classicSkill } from '../public/classicSkill19.js'
import { skillMetrics } from '../public/skillMetrics.js'
import { describe, selfCast, toggleActive } from '../public/ui.js'
import { learning } from '../public/learningRules.js'
import { detailTable, skillCosts } from '../public/learning.js'
import { quickInfo } from '../public/skillHud.js'
import { skillPoint, tapSkillTarget } from '../public/mobile19.js'
import { spellPlan } from '../public/classicSpells.js'
import { corridor22 } from '../public/spellCues22.js'
import { covers, forecast, burstDamage } from '../public/tacticsBot20.js'

const classic={rules:'classic',time:12}
function sample(id,rank=1){
  const def=HEROES.find(v=>v.skills.some(d=>d.id===id))
  const i=def.skills.findIndex(d=>d.id===id)
  const raw=def.skills[i],d=classicSkill(classic,raw,rank)
  const h={code:def.id,kind:'hero',id:1,hp:900,maxHp:1000,team:def.team,x:0,y:-1952,level:16,
    str:50,int:40,agi:60,damage:100,armor:5,range:160,points:1,skillLevels:[0,0,0,0]}
  h.skillLevels[i]=rank
  return {def,i,raw,d,h}
}

test('Classic aura cards show passive rank values and hide the old active boost',()=>{
  const ids=new Set(HEROES.flatMap(def=>def.skills.filter(d=>d.kind==='aura').map(d=>d.id)))
  assert.equal(ids.size,16)
  for(const id of ids){
    const {h,raw,d,i}=sample(id)
    assert.equal(d.kind,'passive',id)
    assert.equal(d.passiveAura,true,id)
    assert.ok(d.metrics25?.length,id)
    assert.deepEqual(skillMetrics(raw,h,1,classic),d.metrics25,id)
    assert.deepEqual(skillCosts(classic,d),[],id)
    assert.match(describe(d),/Hào quang nội tại/)
    const quick=quickInfo(h,classic,raw,i)
    const table=detailTable(raw,h,learning(h,i),classic)
    assert.match(quick,/Hào quang nội tại/)
    assert.match(table,/Kích hoạt tự động/)
    assert.doesNotMatch(quick+table,/quickCosts|Khi bật|Kích hoạt để|Vùng bật|Hồi chiêu/i,id)
    assert.match(quickInfo(h,{rules:'fast'},raw,i),/quickCosts/,id)
    assert.equal(raw.kind,'aura')
  }
})

test('Classic Impale and Zagg Element previews reflect map durations at the last rank',()=>{
  for(const id of ['A011','AUim','A09D']){
    const {d,h}=sample(id,4)
    assert.equal(skillMetrics(d,h,4).filter(([,v])=>v==='2,5 s').length,2,id)
  }
  const {d,h}=sample('T00Q',2)
  assert.ok(skillMetrics(d,h,2).some(([,v])=>v==='35 s'))
})

test('Classic Impale previews and bot targeting stop at the simulated rank distance',()=>{
  const origin={x:0,y:0}
  for(const id of ['A011','AUim','A09D'])for(let r=1;r<=4;r++){
    const {d}=sample(id,r)
    const p={skillId:id,x:100,y:0,corridorRank:r}
    const limit=d.waveDistance
    assert.equal(corridor22(origin,p,d.type).length,limit,id)
    assert.equal(covers(d,origin,p,{x:limit,y:0}),true,id)
    assert.equal(covers(d,origin,p,{x:limit+1,y:0}),false,id)
    assert.equal(corridor22(origin,{...p,corridorRank:undefined},d.type).length,880,id)
  }
})

test('Auto targeting and bot forecasts distinguish Impale cast range from its actual reach',()=>{
  const {s,h,v,i}=botMatch('A011')
  const {d,def}=sample('A011')
  h.attackAt=s.time+3
  v.hp=1
  v.hpRegen=0
  h.skillLevels[i]=1
  v.x=d.waveDistance+1
  assert.ok(tapSkillTarget(s,h,d,v.id).invalid)
  assert.equal(forecast(s,h,def,v,v.x),false)
  v.x--
  assert.equal(tapSkillTarget(s,h,d,v.id).target,v.id)
  assert.equal(forecast(s,h,def,v,v.x),true)
})

test('Self tap and friendly drag ignore enemy locks, dead allies and towers',()=>{
  for(const id of ['A064','AUfa','A03L']){
    const {d,h,raw}=sample(id)
    assert.equal(selfCast(d),false,id)
    assert.equal(selfCast(raw),true,id)
    assert.ok(d.range>0,id)
    const friend={...h,id:2,x:d.range}
    const enemy={...friend,id:3,team:1-h.team}
    const units=[h,enemy,{...friend,id:4,hp:0},{...friend,id:5,kind:'tower'},friend]
    const state={...classic,units}
    const drag=()=>skillPoint(state,h,d,1,0,1,enemy.id)
    assert.deepEqual(tapSkillTarget(state,h,d,enemy.id),{target:h.id},id)
    assert.equal(drag().target,friend.id,id)
    friend.kind='creep'
    assert.equal(drag().target,friend.id,id)
    friend.x++
    assert.equal(drag().target,h.id,id)
    friend.x--
    friend.invulnerable=true
    assert.equal(drag().target,h.id,id)
  }
})

test('Classic spell visuals follow the buff recipient and the active Spirit Link group',()=>{
  const e={kind:'skill',source:1,target:2,x:200,y:0,fromX:0,fromY:0,corridorRank:1,team:1}
  const units=[1,2,3,4].map(id=>({id,x:(id-1)*200,y:0,team:1,hp:500}))
  for(const skillId of ['AUfa','A03L']){
    const jobs=spellPlan({...e,skillId},units)
    assert.ok(jobs.length&&jobs.every(job=>job.owner===e.target),skillId)
  }
  units[1].link25={source:1,ids:[2,3,4]}
  const jobs=spellPlan({...e,skillId:'A064'},units)
  assert.deepEqual(jobs.filter(job=>job.beam).map(job=>job.follow),[3,4])
  assert.deepEqual(jobs.filter(job=>job.name).map(job=>job.owner),[2,3,4])
})

function botMatch(id){
  const {def,i}=sample(id)
  const s=createGame({rules:'classic',size:1,seed:222,slots:[
    {id:0,team:0,hero:def.team?'Hmkg':def.id,level:4,bot:def.team===0},
    {id:5,team:1,hero:def.team?def.id:'Uear',level:4,bot:def.team===1}
  ]})
  s.time=600
  s.units=s.units.filter(u=>u.kind==='hero')
  const h=s.units.find(u=>u.code===def.id),v=s.units.find(u=>u!==h)
  for(const u of s.units)Object.assign(u,{x:u===h?0:150,y:-1952,hp:1800,maxHp:1800,level:10,
    points:0,mp:1500,maxMp:1500,aiShopAt:999,skillLevels:[0,0,0,0],attackAt:0,castAt:0})
  h.skillLevels[i]=1
  const cast=()=>{
    const choices=[]
    think(s,h,a=>{choices.push(a)},()=>{})
    return choices.find(a=>a.type==='cast')
  }
  return {s,h,v,i,cast}
}

test('Bots never activate passive auras or deactivate an active Mana Shield in combat',()=>{
  assert.equal(botMatch('A08M').cast(),undefined)
  for(const id of ['A08U','ANms']){
    const {s,h,i,cast}=botMatch(id)
    const {d}=sample(id)
    assert.equal(toggleActive(s,h,d),false)
    assert.equal(cast()?.index,i,id)
    h.shellUntil=Number.MAX_SAFE_INTEGER
    assert.equal(toggleActive(s,h,d),true)
    assert.equal(cast(),undefined,id)
    assert.doesNotMatch(describe(d),/undefined|MP\/s/)
  }
})

test('Bot estimates allow an active Classic Mana Shield to absorb the full impact',()=>{
  const {s,h,v}=botMatch('A011')
  const {d}=sample('A011')
  const damage=burstDamage(s,h,v,d,1)
  assert.ok(damage>0)
  v.shellUntil=s.time+12
  v.absorption=2
  assert.equal(burstDamage(s,h,v,d,1),0)
  v.mp=5
  assert.equal(burstDamage(s,h,v,d,1),damage-10)
})

test('Bots protect a wounded teammate under attack with a targeted Classic buff',()=>{
  for(const id of ['AUfa','A064']){
    const {s,h,v,cast}=botMatch(id)
    const ally={...h,id:++s.uid,slot:h.slot+1,x:120,hp:320,bot:false}
    s.units.push(ally)
    v.target=ally.id
    assert.equal(cast()?.target,ally.id,id)
  }
})
