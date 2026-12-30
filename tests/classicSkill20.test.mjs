import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { createGame, command, step } from '../public/sim.js'
import { abilityTick, afterSpell, defendHit, passiveHit, clearAbilities } from '../public/abilities.js'
import { classicSkill } from '../public/classicSkill19.js'
import { skillMetrics } from '../public/skillMetrics.js'
import { learning } from '../public/learningRules.js'

const skills=new Map(HEROES.flatMap(h=>h.skills.map(d=>[d.id,d])))
const rank=(id,r)=>classicSkill({rules:'classic'},skills.get(id),r)
const api={
  damage:(_h,v,n)=>v.hp=Math.max(0,v.hp-n),
  heal:(_h,v,n)=>v.hp=Math.min(v.hp+n,v.maxHp),
  snap:(x,y)=>({x,y}),
  summon:()=>({})
}
function match(light='Npbm',dark='O00L'){
  const s=createGame({rules:'classic',size:1,seed:301,slots:[
    {id:0,team:0,hero:light},{id:5,team:1,hero:dark}
  ]})
  s.units=s.units.filter(u=>u.kind==='hero').sort((a,b)=>a.team-b.team)
  for(const u of s.units)Object.assign(u,{level:16,hp:8000,maxHp:8000,mp:1000,maxMp:1000,
    x:u.team*100,y:-1952,skillLevels:[0,0,0,0],mode:'stop'})
  return [s,...s.units]
}
const copy=(s,v,props={})=>{
  const next={...structuredClone(v),id:500+s.units.length,...props}
  s.units.push(next)
  return next
}
function ticks(s,h,count,dt=1){
  for(let i=0;i<count;i++){s.time+=dt;abilityTick(s,h,dt,api)}
}
test('Classic metrics fit four rows and preserve numeric zero overrides for every learnable rank',()=>{
  const [s,h]=match()
  for(const def of HEROES){
    const sample={...h,code:def.id}
    for(const [i,d] of def.skills.entries())for(let r=1;r<=learning(sample,i).max;r++){
      const rows=skillMetrics(d,sample,r,s)
      assert.ok(rows.length>0&&rows.length<=4,d.id)
      assert.doesNotMatch(JSON.stringify(rows),/NaN|Infinity|null|undefined/,d.id)
    }
  }
  assert.equal(rank('A008',4).reflect,0)
  assert.equal(rank('A082',4).fixedDamage,0)
  assert.equal(rank('A02L',3).splashDamage,0)
})
test('Breath ignites only intoxicated targets, respects immunity, ends after five pulses and does not follow a respawn',()=>{
  const [s,h,v]=match()
  const far=copy(s,v,{x:500}),immune=copy(s,v,{magicUntil:4}),reborn=copy(s,v)
  afterSpell(s,h,rank('ANdh',4),4,v,v,api)
  assert.equal(v.hazeUntil,12)
  assert.equal(v.moveSlow,.5)
  assert.ok(Math.abs(v.missChance-55)<.001)
  assert.ok(!immune.hazeUntil&&!far.hazeUntil)
  afterSpell(s,h,rank('ANbf',3),3,v,v,api)
  assert.deepEqual([v.hp,far.hp,immune.hp],[7780,7780,8000])
  reborn.deaths++
  v.x=1800
  ticks(s,h,6)
  assert.deepEqual([v.hp,far.hp,immune.hp,reborn.hp],[7675,7780,8000,7780])
})
test('Nova distinguishes the chosen target from equal-position neighbors, even with a zero splash field',()=>{
  for(const [id,main,area] of [['AUfn',450,250],['A02E',500,250],['A099',400,200],['A02L',800,0]]){
    const [s,h,v]=match(),target=copy(s,v),r=id==='A02L'?3:4
    afterSpell(s,h,rank(id,r),r,target,target,api)
    assert.deepEqual([8000-target.hp,8000-v.hp],[main,area],id)
  }
})
test('Converse Charge prioritizes low health and heals damaged allies, Entrapment permits attacks and spells',()=>{
  const [s,h,v]=match()
  const enemies=[550,500,450,400].map(hp=>copy(s,v,{hp}))
  const allies=[700,600,500,400].map(hp=>copy(s,h,{hp}))
  afterSpell(s,h,rank('A07G',2),2,null,h,api)
  assert.deepEqual(enemies.map(u=>u.hp),[550,300,250,200])
  assert.deepEqual(allies.map(u=>u.hp),[700,1000,900,800])
  afterSpell(s,h,rank('A07E',2),2,v,v,api)
  assert.deepEqual([v.root,v.stun],[7,0])
  assert.ok(!v.disarmedUntil)
})
test('Entangling Roots differs from a stun and uses separate hero and creep durations',()=>{
  const [s,h,v]=match('O00K')
  const creep=copy(s,v,{kind:'creep'})
  for(const target of [v,creep])afterSpell(s,h,rank('A004',4),4,target,target,api)
  assert.deepEqual([v.stun,v.root,v.attackAt,creep.root],[0,6,6,21])
  assert.equal(v.hp,7950)
  clearAbilities(v)
  ticks(s,h,2)
  assert.deepEqual([v.hp,creep.hp],[7950,7850])
})
test('Mana Discharge uses the caster as origin and burns MP without a hidden damage bonus',()=>{
  const [s,h,v]=match('O00K')
  const far=copy(s,v,{x:601}),immune=copy(s,v,{magicUntil:2})
  h.skillLevels[1]=3
  assert.equal(command(s,h.slot,{type:'cast',index:1,x:1200,y:h.y}),undefined)
  assert.deepEqual([v.hp,v.mp,far.mp,immune.mp],[8000,760,1000,1000])
})
test('Repeated Oscillation and Fulmination procs honor internal cooldown and distinct ranges',()=>{
  for(const [hero,hp,farHp] of [['E00E',7880,8000],['Nfir',7900,7900]]){
    const [s,h,v]=match(hero),far=copy(s,v,{x:490})
    h.skillLevels[2]=4
    for(let i=0;i<100;i++)defendHit(s,v,h,100,api)
    assert.deepEqual([v.hp,far.hp,h.reactionAt],[hp,farHp,.25])
    s.time=.25
    for(let i=0;i<100;i++)defendHit(s,v,h,100,api)
    assert.equal(v.hp,2*hp-8000)
  }
})
test('Deadfall tracks the right life and Plunder gives only a permitted roll for each proc',()=>{
  const [s,h,v]=match('Hmkg','Ogld')
  v.skillLevels[2]=4
  h.x=750
  for(let i=0;i<250&&!v.pendingSpells?.length;i++)passiveHit(s,v,h,100,api)
  assert.ok(v.pendingSpells?.length)
  ticks(s,v,1,.7)
  assert.deepEqual([h.x-v.x,h.hp],[250,7900])
  const [other,a,b]=match('Hmkg','Nalc')
  b.skillLevels[2]=4
  let gains=0
  for(let i=0;i<100;i++){
    const before=b.gold
    defendHit(other,a,b,100,api)
    if(b.gold===before)continue
    gains++
    assert.ok(b.gold-before>=15&&b.gold-before<=40)
  }
  assert.ok(gains>0&&gains<100)
})
test('Demonic Fate waits 3.5 s and uses the three-lane rectangle at impact',()=>{
  const [s,h,v]=match()
  const outside=copy(s,h,{x:3361})
  afterSpell(s,v,rank('A07Y',3),3,null,v,api)
  ticks(s,v,1,3.45)
  assert.equal(h.hp,8000)
  h.cloakUntil=10
  ticks(s,v,1,.05)
  assert.deepEqual([h.hp,outside.hp],[7250,8000])
})
test('Omnislash opener plus 7 or 12 random cuts, and 25 Divine Intervention blasts, survive JSON save/load',()=>{
  for(const [id,r,count] of [['A094',1,8],['A094',2,13],['A07S',3,25]]){
    const [s,h,v]=match('O00K','Opgh')
    const caster=id==='A094'?v:h,target=id==='A094'?h:v
    afterSpell(s,caster,rank(id,r),r,target,target,api)
    assert.equal(caster.pendingSpells[0].n,count)
    step(s,.55)
    const twin=JSON.parse(JSON.stringify(s))
    step(s,3.5)
    step(twin,3.5)
    assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(twin)))
    assert.ok(!caster.pendingSpells?.length)
    assert.ok(target.hp<8000)
  }
})
