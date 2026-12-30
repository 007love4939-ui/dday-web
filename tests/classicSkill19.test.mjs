import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { classicSkill } from '../public/classicSkill19.js'
import { skillMetrics } from '../public/skillMetrics.js'
import { learning } from '../public/learningRules.js'
import { abilityTick, afterSpell, clearAbilities, passiveHit, tickClassicMines } from '../public/abilities.js'
import { createGame, command, step } from '../public/sim.js'

const classic={rules:'classic'}
const spell=id=>HEROES.flatMap(h=>h.skills).find(d=>d.id===id)
const rank=(id,r)=>classicSkill(classic,spell(id),r)
const api={damage:(_h,u,n)=>u.hp=Math.max(0,u.hp-n),heal:(_h,u,n)=>u.hp+=n}
function duel(enemy='Otcc',ally='Hmkg'){
  const s=createGame({rules:'classic',size:1,seed:77,slots:[
    {id:0,team:0,hero:ally},{id:5,team:1,hero:enemy}
  ]})
  s.units=s.units.filter(u=>u.kind==='hero')
  const [a,b]=s.units.sort((a,b)=>a.team-b.team)
  for(const u of [a,b])Object.assign(u,{x:u.team*100,y:-1952,hp:5000,maxHp:5000,mp:1000,maxMp:1000,
    level:16,mode:'stop',skillLevels:[4,4,4,2],armor:0})
  return {s,a,b}
}
test('Classic rank views stay finite and isolated across all 78 heroes and four skill slots',()=>{
  const before=JSON.stringify(HEROES)
  for(const hero of HEROES){
    const h={code:hero.id,level:16,damage:100,hp:1000,maxHp:1000,int:30,agi:30,skillLevels:[4,4,4,2]}
    for(const [i,d] of hero.skills.entries()){
      assert.equal(classicSkill({rules:'fast'},d,1),d)
      assert.equal(classicSkill({rules:'training'},d,1),d)
      let labels
      for(let r=1;r<=learning(h,i).max;r++){
        const view=classicSkill(classic,d,r)
        assert.ok([view.cost,view.cd,view.radius,view.range].every(n=>Number.isFinite(n)&&n>=0),d.id)
        assert.equal(classicSkill(classic,classicSkill(classic,d,1),r),view)
        const metrics=skillMetrics(view,h,r)
        assert.deepEqual(skillMetrics(d,h,r,classic),metrics)
        assert.doesNotMatch(JSON.stringify(metrics),/NaN|Infinity|null|undefined/,[d.id,r].join(' '))
        labels??=metrics.map(row=>row[0])
        assert.deepEqual(metrics.map(row=>row[0]),labels,d.id)
      }
    }
  }
  assert.equal(JSON.stringify(HEROES),before)
  assert.deepEqual([1,2,3].map(r=>rank('AOre',r).cd),[240,210,180])
  assert.equal(rank('A03E',4).range,4200)
})

test('Ensnare locks movement alone, permits attacks and spells, and expires cleanly',()=>{
  const {s,a,b}=duel('O001')
  assert.deepEqual([1,2,3,4].map(r=>rank('T005',r).heroDuration),[3,4,5,6])
  assert.equal(command(s,b.slot,{type:'cast',index:0,target:a.id}),undefined)
  assert.deepEqual([b.mp,b.cd[0],a.root,a.stun,a.hp],[935,11,6,0,5000])
  assert.equal(command(s,a.slot,{type:'move',x:-400,y:a.y}),undefined)
  step(s,.5)
  assert.equal(a.x,0)
  assert.equal(command(s,a.slot,{type:'attack',target:b.id}),undefined)
  step(s,1)
  assert.ok(b.hp<5000)
  assert.equal(command(s,a.slot,{type:'cast',index:1,target:b.id}),undefined)
  assert.equal(b.stun,0)
  step(s,.5)
  assert.equal(b.stun,4)
  assert.equal(command(s,a.slot,{type:'move',x:-400,y:a.y}),undefined)
  step(s,4.6)
  assert.equal(a.root,0)
  assert.ok(a.x<0)
  a.root=2
  clearAbilities(a)
  assert.ok(!a.root)
})

test('Every active Classic rank casts with its advertised cost and cooldown, then remains finite',()=>{
  let count=0,auras=0
  for(const hero of HEROES){
    const {s}=hero.team?duel(hero.id):duel('Otcc',hero.id)
    for(const [i,d] of hero.skills.entries()){
      if(d.kind==='passive')continue
      for(let r=1;r<=learning(s.units[hero.team],i).max;r++){
        const branch=structuredClone(s)
        const h=branch.units[hero.team],v=branch.units[1-hero.team]
        let target=d.kind==='heal'?h:v
        const skill=classicSkill(branch,d,r),msg=hero.id+' '+d.id+' '+r
        h.skillLevels[i]=r
        if(skill.passiveAura){
          assert.equal(command(branch,h.slot,{type:'cast',index:i}),'Kỹ năng bị động',msg)
          assert.equal(skill.cost+skill.cd,0,msg)
          auras++
          continue
        }
        if(skill.allyTarget)target=h
        h.mp=h.maxMp=10000
        v.x=60
        assert.equal(command(branch,h.slot,{type:'cast',index:i,target:target.id,x:target.x,y:target.y}),undefined,msg)
        assert.equal(h.cd[i],skill.cd,msg)
        // Two effects explicitly restore the caster's mana on activation.
        if(!['manaAura','rest'].includes(d.type))assert.equal(h.mp,10000-skill.cost,msg)
        step(branch,1.1)
        for(const u of branch.units){
          assert.ok(Number.isFinite(u.x+u.y+u.hp+u.maxHp+u.damage+u.armor+u.range+u.speed),msg)
        }
        count++
      }
    }
  }
  assert.ok(auras>0)
  assert.equal(count+auras,977)
})

test('Storm Bolt uses map damage and separate target durations, without stat scaling',()=>{
  for(const r of [1,2,3,4]){
    const {s,a,b}=duel()
    a.skillLevels[1]=r
    b.x=601
    assert.match(command(s,a.slot,{type:'cast',index:1,target:b.id}),/tầm/)
    assert.equal(a.mp,1000)
    b.x=600
    assert.equal(command(s,a.slot,{type:'cast',index:1,target:b.id}),undefined)
    assert.deepEqual([a.cd[1],a.mp,b.stun,b.hp],[11,910,0,5000])
    const delay=.4+600/rank('AHtb',r).missileSpeed
    assert.equal(s.events.at(-1).flight,delay)
    step(s,Math.floor((delay-1e-6)*20)/20)
    assert.deepEqual([b.stun,b.hp],[0,5000])
    step(s,.05)
    assert.equal(b.stun,r)
    assert.ok(b.hp<5000)
    const v={...b,kind:'creep',stun:0,hp:1000}
    afterSpell(s,a,spell('AHtb'),r,v,v,api)
    assert.deepEqual([1000-v.hp,v.stun],[[100,150,200,300][r-1],2*r])
  }
})

test('Classic missiles preserve joystick intent, survive save/load and recheck immunity on arrival',()=>{
  const {s,a,b}=duel()
  b.x=550
  assert.equal(command(s,a.slot,{type:'move',x:-400,y:a.y}),undefined)
  assert.equal(command(s,a.slot,{type:'cast',index:1,target:b.id}),undefined)
  assert.equal(s.bolts.length,1)
  assert.equal(s.events.at(-1).flight,s.bolts[0].at)
  assert.equal(s.events.at(-1).launch,.4)
  assert.ok(Math.abs(s.events.at(-1).flight-.95)<1e-7)
  step(s,.2)
  assert.equal(a.x,0)
  assert.equal(b.hp,5000)
  step(s,.35)
  assert.ok(a.x<0)
  assert.equal(b.stun,0)
  const restore=()=>JSON.parse(JSON.stringify(s))
  const twin=restore(),immune=restore(),lost=restore(),dead=restore()
  immune.units[1].magicUntil=2
  lost.units[1].deaths=1
  dead.units[0].hp=0
  dead.units[0].respawn=10
  for(const branch of [s,twin,immune,lost,dead])step(branch,.7)
  assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(twin)))
  assert.ok(b.stun>3&&b.hp<5000)
  assert.ok(dead.units[1].hp<5000)
  for(const branch of [immune,lost])assert.deepEqual([branch.units[1].hp,branch.units[1].stun],[5000,0])
  assert.ok(!s.bolts)
})

test('Stun or death before the cast point interrupts Storm Bolt',()=>{
  for(const changes of [{stun:.5},{hp:0,respawn:10}]){
    const {s,a,b}=duel()
    assert.equal(command(s,a.slot,{type:'cast',index:1,target:b.id}),undefined)
    step(s,.1)
    Object.assign(a,changes)
    step(s,1)
    assert.deepEqual([b.stun,b.hp,s.bolts],[0,5000,undefined])
  }
})

test('Both Kaboom variants pause the caster for three seconds and apply rank-specific slows',()=>{
  for(const id of ['T00H','T008'])for(const r of [1,2,3]){
    const {s,a,b}=duel('Otcc','H002')
    const [h,target]=id==='T00H'?[b,a]:[a,b]
    const d=rank(id,r)
    assert.deepEqual([d.cost,d.cd,d.range],[130+20*r,130+20*r,0])
    const outside={...target,id:200,x:h.x+601}
    s.units.push(outside)
    afterSpell(s,h,d,r,null,h,api)
    assert.deepEqual([h.hp,h.stun,outside.hp,target.hp,target.slow],[5000,3,5000,5000-(300+200*r),3+2*r])
    assert.deepEqual([target.moveSlow,target.attackSlow],[(4+r)/10,(3+r)/10])
    assert.match(command(s,h.slot,{type:'cast',index:0}),/choáng/)
    step(s,3)
    assert.equal(h.stun,0)
    step(s,6)
    assert.ok(!target.moveSlow&&!target.attackSlow)
  }
})

test('Goblin Mine arms once, survives its owner and saves, includes splash, and expires',()=>{
  const {s,a,b}=duel()
  const side={...a,id:200,x:b.x+399}
  s.units.push(side)
  assert.equal(command(s,b.slot,{type:'cast',index:2,x:a.x,y:a.y}),undefined)
  assert.deepEqual([b.mp,b.cd[2],b.mines[0].x,b.mines[0].expires],[900,12,b.x,60])
  clearAbilities(b)
  s.time=2.95
  tickClassicMines(s,b,api)
  assert.equal(a.hp,5000)
  s.time=3
  const save=JSON.parse(JSON.stringify(s))
  tickClassicMines(s,b,api)
  tickClassicMines(save,save.units[1],api)
  assert.equal(JSON.stringify(s),JSON.stringify(save))
  assert.deepEqual([a.hp,side.hp,b.mines],[4500,4500,undefined])
  afterSpell(s,b,spell('T007'),1,null,b,api)
  s.time=63
  tickClassicMines(s,b,api)
  assert.deepEqual([a.hp,b.mines],[4500,undefined])
})

test('Wind Walk grants movement and one ambush, revealed by a hit or another skill',()=>{
  const {s,a,b}=duel()
  assert.equal(command(s,b.slot,{type:'cast',index:0}),undefined)
  assert.deepEqual([b.cd[0],b.cloakUntil,b.ambushDamage],[46,30,125])
  assert.ok(b.windSpeed>0)
  assert.ok(command(s,a.slot,{type:'cast',index:1,target:b.id}))
  assert.equal(passiveHit(s,b,a,100,api),225)
  assert.equal(passiveHit(s,b,a,100,api),100)
  assert.ok(!b.cloakUntil&&!b.windSpeed)
  afterSpell(s,b,spell('A089'),2,null,b,api)
  assert.deepEqual([b.cloakUntil,b.windSpeed],[20,.3])
  afterSpell(s,b,spell('T007'),1,null,b,api)
  assert.ok(!b.cloakUntil&&!b.windSpeed)
  afterSpell(s,b,spell('A089'),1,null,b,api)
  s.time=10
  abilityTick(s,b,.05,api)
  assert.ok(!b.cloakUntil&&!b.windSpeed)
})

test('Immolation ticks at rank damage until deactivated and Avatar expires at map duration',()=>{
  const {s,a,b}=duel('O001')
  afterSpell(s,b,spell('AEim'),4,null,b,api)
  s.time=1
  abilityTick(s,b,.05,api)
  assert.deepEqual([b.mp,a.hp],[995,4940])
  afterSpell(s,b,spell('AEim'),4,null,b,api)
  s.time=2
  abilityTick(s,b,.05,api)
  assert.equal(a.hp,4940)
  afterSpell(s,b,spell('A074'),2,null,b,api)
  assert.deepEqual([b.maxHp,b.armor,b.magicUntil],[5800,15,72])
  s.time=72
  abilityTick(s,b,.05,api)
  assert.deepEqual([b.maxHp,b.armor,b.form],[5000,0,undefined])
})
