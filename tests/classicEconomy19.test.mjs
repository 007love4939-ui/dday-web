import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classicKill, CLASSIC_START } from '../public/classicEconomy19.js'
import { classicLoot } from '../public/classicLoot19.js'
import { unitRows } from '../public/classicUnits19.js'
import { createGame, command, step } from '../public/sim.js'

const hero = (slot, x = 0, level = 1) => ({kind:'hero', id:slot+1, slot, level, hp:100, x, y:0,
  team:0, farm:0, earned:0, assists:0, xp:0, ...CLASSIC_START})
const victim = (code, props={}) => ({kind:'creep', id:100, team:1, x:0, y:0, code, ...props})
const match = rules => createGame({rules,size:2,seed:199,slots:[
  {id:0,team:0,hero:'Hmkg'}, {id:1,team:0,hero:'Hpal'}, {id:5,team:1,hero:'Ulic'}
]})
test('All Classic battlefield units have numeric map loot records',()=>{
  for (const code of Object.keys(unitRows)) {
    assert.ok(classicLoot[code]?.length===5 && classicLoot[code].every(Number.isInteger),code)
  }
})
test('Classic idle heroes regenerate but gain no free gold, wood or XP',()=>{
  for (const rules of ['classic','random']) {
    const s=match(rules), h=s.units.find(u=>u.slot===0)
    s.nextWave=100
    h.hp-=100
    step(s,25)
    assert.equal(h.hp,h.maxHp)
    if(rules==='classic')assert.deepEqual([h.gold,h.wood,h.earned,h.xp,h.level],[800,0,0,0,1])
    else assert.deepEqual([h.gold,h.wood,h.earned,h.xp,h.level],[775,3,175,45,1])
  }
})
test('Classic simulation applies the XP handicap once on a shared lane last hit',()=>{
  const s=match('classic')
  step(s,15)
  const a=s.units.find(u=>u.slot===0), b=s.units.find(u=>u.slot===1)
  const u=s.units.find(u=>u.kind==='creep' && u.team===1 && u.lane===1)
  Object.assign(a,{x:0,y:-1952})
  Object.assign(b,{x:-900,y:-1952,mode:'stop'})
  Object.assign(u,{x:75,y:-1952,hp:1,stun:5})
  assert.equal(command(s,0,{type:'attack',target:u.id}),undefined)
  step(s,2)
  assert.equal(u.hp,0)
  assert.deepEqual([a.farm,a.wood,a.xp,b.farm,b.wood,b.xp,b.earned],[1,1,18,0,0,18,0])
  assert.ok(a.gold>=952 && a.gold<=956)
})
function kill(u, {s={seed:199}, owner=hero(0), killer=owner, nearby=owner?[owner]:[]}={}) {
  const events=[]
  classicKill(s,u,killer,owner,nearby,(_s,h,n)=>{h.xp+=n},
    (_s,kind,_u,text,_from,extra)=>events.push({kind,text,...extra}))
  return {owner, events}
}

test('Classic uses map variant ID, inherited dice and point values for last hits',()=>{
  assert.deepEqual(CLASSIC_START,{gold:800,wood:0})
  assert.deepEqual(classicLoot.nrel,[150,2,3,100,2])
  assert.deepEqual(classicLoot.ntrv,[150,2,3,100,3])
  for (const [code,props,min,max,wood,xp] of [
    ['hfoo',{},61,80,1,40], ['ugho',{},61,80,1,40],
    ['h005',{},101,120,2,85], ['u002',{},101,120,2,85],
    ['earc',{mapCode:'e001'},101,120,2,85],
    ['uabo',{mapCode:'u004'},151,180,3,150],
    ['nbdo',{mapCode:'nbwm'},201,220,5,340],
    ['u00I',{},216,240,1,40], ['owtw',{kind:'tower'},150,150,1,25],
    ['hbar',{kind:'tower'},0,0,1,0]
  ]) {
    const {owner:h,events:[e]} = kill(victim(code,props))
    assert.ok(h.earned>=min && h.earned<=max,code)
    assert.deepEqual([h.gold,h.wood,h.xp,h.farm],[800+h.earned,wood,xp,props.kind?0:1],code)
    assert.deepEqual([e.slot,e.gold,e.wood],[0,h.earned,wood],code)
  }
})

test('Classic rolls survive JSON replay and vary across dying units',()=>{
  const seen=new Set()
  for(let id=10;id<100;id++){
    const u=victim('hfoo',{id}),s={seed:81}
    const before=kill(u,{s})
    assert.deepEqual(before,kill(JSON.parse(JSON.stringify(u)),{s:JSON.parse(JSON.stringify(s))}))
    seen.add(before.owner.earned)
    assert.deepEqual(s,{seed:81})
  }
  assert.ok(seen.size>10)
})

test('Classic shares XP within 1200, capped heroes do not dilute it and only last hit earns',()=>{
  const owner=hero(0), ally=hero(1,1200), capped=hero(2,30,100), far=hero(3,1201), dead=hero(4)
  dead.hp=0
  const nearby=[owner,ally,capped,far,dead]
  kill(victim('ugho'),{owner,nearby})
  assert.deepEqual(nearby.map(h=>h.xp),[20,20,0,0,0])
  assert.deepEqual(nearby.slice(1).map(h=>h.earned),[0,0,0,0])
  kill(victim('hfoo'),{owner:far,killer:{kind:'creep',team:0,owner:far.id},nearby})
  assert.equal(far.xp,0)
  assert.equal(far.wood,1)
  assert.deepEqual([owner.xp,ally.xp],[40,40])
})

test('Hero kills use JASS bounty phase, nearby assists award no coins',()=>{
  for(const bounty of [1,2]){
    const owner=hero(0), ally=hero(1)
    kill(victim('Hmkg',{kind:'hero',level:6}),{s:{seed:11,bounty},owner,nearby:[owner,ally]})
    assert.deepEqual([owner.earned,owner.wood,owner.xp,owner.farm],[500*bounty,5*bounty,200,0])
    assert.deepEqual([ally.earned,ally.wood,ally.xp,ally.assists],[0,0,200,1])
  }
})

test('Classic bosses pay their own native bounty and neutral deaths give no lumber',()=>{
  for(const [code,team,min,max,wood] of [
    ['N010',2,15008,15024,0],['Ecen',1,2008,2024,1],['Nmag',1,2008,2024,1],
    ['n001',1,513,604,1],['n00W',2,154,162,0]
  ]){
    const {owner:h}=kill(victim(code,{team,boss:true,bonusGold:500}))
    assert.ok(h.earned>=min && h.earned<=max,code)
    assert.equal(h.wood,wood)
  }
  const h=hero(0,0,5)
  kill(victim('n00U',{team:2}),{owner:h})
  assert.equal(h.xp,0)
  assert.equal(kill(victim('n00W',{team:2})).owner.xp,120)
})

test('Tower kills, illusions and stand-in meshes cannot generate free farm',()=>{
  const h=hero(0)
  for (const [u,options] of [
    [victim('ugho'),{owner:null,killer:{kind:'tower',team:0}}],
    [victim('Hmkg',{illusion:true,owner:9}),{owner:h}],
    [victim('nmgd',{owner:9}),{owner:h}],
    [victim('ugho',{team:0}),{owner:h}]
  ]){
    const {events}=kill(u,{...options,nearby:[h]})
    assert.equal(events.length,0)
  }
  assert.deepEqual(h,hero(0))
  kill(victim('ugho'),{owner:null,killer:{kind:'creep',team:0},nearby:[h]})
  assert.deepEqual([h.xp,h.earned,h.wood,h.farm],[40,0,0,0])
})

test('Hired troops keep full XP and do not trigger the army lumber bonus',()=>{
  const {owner:h}=kill(victim('u00I',{mapCode:'u00I',owner:5,hired:true}))
  assert.deepEqual([h.xp,h.wood,h.farm],[40,0,1])
  assert.ok(h.earned>=216 && h.earned<=240)
  const {owner:a}=kill(victim('ugho',{mapCode:'ugho',owner:5}))
  assert.deepEqual([a.xp,a.wood,a.farm],[20,0,0])
})

test('Classic simulator awards only the last hitter for a boss death',()=>{
  const s=match('classic')
  step(s,15)
  const a=s.units.find(u=>u.slot===0), b=s.units.find(u=>u.slot===1)
  const u=s.units.find(u=>u.kind==='creep' && u.team===1 && u.lane===1)
  Object.assign(a,{x:0,y:-1952})
  Object.assign(u,{x:75,y:-1952,hp:1,stun:5,boss:true,name:'Judge',team:2,judge:true,mapCode:'N010',bonusGold:1500})
  assert.equal(command(s,0,{type:'attack',target:u.id}),undefined)
  step(s,2)
  assert.equal(u.hp,0)
  assert.deepEqual([b.earned,b.wood,a.wood],[0,0,0])
  assert.ok(a.earned>=15008 && a.earned<=15024)
})
