import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { createGame, step, command } from '../public/sim.js'
import { classicSkill } from '../public/classicSkill19.js'
import { skillMetrics } from '../public/skillMetrics.js'
import { auraData25, auraTick25, auraPulse25, auraOnAttack25 } from '../public/classicAura25.js'
import { tick25, put25 } from '../public/status25.js'

const skills=new Map(HEROES.flatMap(h=>h.skills.map(d=>[d.id,d])))
const api={
  heal:(_h,v,n)=>v.hp=Math.min(v.maxHp,v.hp+n),
  damage:(_h,v,n)=>v.hp=Math.max(0,v.hp-n)
}
function arena(){
  const s={time:0,rules:'classic',units:[]}
  const add=(props={})=>{
    const u={id:s.units.length+1,kind:'creep',team:0,x:0,y:0,range:150,hp:100,maxHp:1000,...props}
    s.units.push(u)
    return u
  }
  const h=add({kind:'hero',mp:0,maxMp:100})
  const scan=(id,r=4,source=h)=>auraTick25(s,source,skills.get(id),r,api)
  return {s,h,add,scan}
}

// Values after applying the object overrides to the embedded AbilityData.slk.
const cases={
  A08M:{speed:[-.1,-.15,-.2,-.25]},
  A08T:{power:[-.07,-.11,-.15,-.19]},
  A065:{armor:[-3,-4,-5,-6]},
  AHad:{armor:[3,5,7,9]},
  A08V:{armor:[3,5,7,9],light:[1,2,3,4]},
  A058:{power:[.1,.2,.25,.3]},
  AEar:{power:[.1,.2,.3,.35]},
  AOae:{speed:[.1,.2,.3,.4],rate:[.05,.1,.15,.2]},
  A02X:{speed:[.2,.3,.4,.5],rate:[.05,.05,.05,.05]},
  AUau:{speed:[.1,.2,.3,.4],unholy:[1,2,3,4]},
  AHab:{brilliance:[.75,1.5,2.25,3]},
  AUav:{leech:[.15,.2,.25,.35]},
  A03T:{reflect:[.07,.17,.27,.37]},
  AEah:{reflect:[.1,.15,.25,.3]},
  TSPA:{plague:[4,6,8,10]},
  A07Q:{serenity:[1,2,3,4]}
}

test('64 Classic aura ranks use passive previews, exact edges and correct recipients',()=>{
  assert.equal(auraData25({id:'AHtc'},1),null)
  assert.deepEqual([...skills.values()].filter(d=>d.kind==='aura').map(d=>d.id).sort(),Object.keys(cases).sort())
  for(const [id,fields] of Object.entries(cases))for(let r=1;r<=4;r++){
    const {s,h,add,scan}=arena()
    const raw=skills.get(id),d=classicSkill(s,raw,r)
    const team=+['A065','A08M','A08T','TSPA'].includes(id)
    const radius=({A065:500,A08M:600,TSPA:100+50*r})[id]??900
    const view=auraData25(raw,r)
    assert.deepEqual([d.kind,d.cost,d.cd,d.radius],['passive',0,0,radius],id)
    assert.deepEqual(skillMetrics(d,h,r,s),view.metrics,id)
    assert.deepEqual(view.metrics.at(-1),['Bán kính',String(radius)],id)
    assert.doesNotMatch(view.desc,/kích hoạt|khi bật/i)
    assert.equal(classicSkill({rules:'fast'},raw,r).kind,'aura')
    const unit={team,x:radius,mp:0,maxMp:100,range:id==='AEar'?500:150}
    const target=add(unit)
    const others=[add({...unit,x:radius+.01}),add({...unit,team:1-team}),
      add({...unit,hp:0}),add({...unit,kind:'tower'}),add({...unit,kind:'base'})]
    scan(id,r)
    const values=Object.fromEntries(Object.entries(fields).map(([k,vs])=>[k,vs[r-1]]))
    assert.deepEqual(target.fx25,values,id+' '+r)
    for(const u of others)assert.equal(u.fx25,undefined,id)
    if(team)assert.equal(h.fx25,undefined,id)
  }
})

test('aura families coexist while matching gear and duplicate heroes keep only the strongest bonus',()=>{
  for(const reverse of [true,false]){
    const {s,h,add,scan}=arena()
    const other=add({kind:'hero'}),archer=add({range:500}),creep=add(),enemy=add({team:1})
    const order=['A058','AEar','AUav','AEah','AHad','AOae']
    for(const id of reverse?order.reverse():order)scan(id)
    scan('AUav',1,other)
    scan('A08T',4,enemy)
    scan('A065',4,enemy)
    assert.deepEqual(creep.fx25,{power:.11,leech:.35,reflect:.3,armor:3,speed:.4,rate:.2})
    assert.equal(archer.fx25.power,.46)
    assert.equal(archer.fx25.leech,undefined)
    assert.equal(archer.fx25.reflect,.3)
    put25(s,creep,'command',other,3,{power:.75})
    put25(s,creep,'devotion',other,3,{armor:12})
    put25(s,creep,'endurance',other,3,{speed:.4,rate:.25})
    assert.deepEqual(creep.fx25,{power:.56,leech:.35,reflect:.3,armor:6,speed:.4,rate:.25})
    s.time=1
    scan('AUav',1,other)
    s.time=1.25
    tick25(s,creep)
    assert.deepEqual(creep.fx25,{power:.75,leech:.15,speed:.4,rate:.25,armor:12})
    assert.equal(h.auraId,undefined)
  }
})

test('Light and Serenity roll separately on creeps. Inner Fire refreshes without stacking',()=>{
  for(let r=1;r<=4;r++){
    const {s,add,scan}=arena()
    const a=add(),v=add({team:1}),opponent=add({kind:'hero',team:1})
    scan('A08V',r)
    scan('A07Q',r,opponent)
    const rolls=[]
    const hit=()=>auraOnAttack25(s,a,v,api,(_s,u,n)=>{rolls.push([u.id,n]);return true})
    hit()
    assert.deepEqual(rolls,[[a.id,2*r],[v.id,3*r]])
    assert.equal(v.hp,100+20*r)
    assert.equal(a.fx25.power,.15)
    s.time=1
    hit()
    s.time=20
    tick25(s,a)
    assert.deepEqual(a.fx25,{power:.15})
    s.time=21
    tick25(s,a)
    assert.equal(a.fx25,undefined)
  }
})

test('plague lasts ten seconds after exposure, survives serialization and respects organic ground targeting',()=>{
  const {s,h,add,scan}=arena()
  const v=add({team:1,hp:200})
  const excluded=[add({team:1,mapCode:'ebal'}),add({team:1,mapCode:'u007'}),add({team:1,invulnerable:true})]
  scan('TSPA',4)
  scan('TSPA',2,add({kind:'hero'}))
  for(const u of excluded)assert.equal(u.fx25,undefined)
  h.hp=0
  v.x=1200
  let copy=s
  for(let i=0;i<=22;i++){
    copy=JSON.parse(JSON.stringify(copy))
    copy.time=i/2
    const target=copy.units[1]
    tick25(copy,target)
    auraPulse25(copy,target,api)
    assert.equal(target.hp,200-10*Math.min(10,1+Math.floor(i/2)))
  }
})

test('regeneration applies once per second and preserves fractional mana and resource caps',()=>{
  const {s,h,add,scan}=arena()
  const ally=add({kind:'hero'})
  for(let i=0;i<4;i++){
    s.time=i
    scan('AHab',1)
    scan('AUau',1)
    scan('AUau',4,ally)
    auraPulse25(s,h,api)
    auraPulse25(s,h,api)
  }
  assert.deepEqual([h.hp,h.mp],[116,3])
  h.hp=999
  h.mp=99.9
  s.time=4
  auraPulse25(s,h,api)
  assert.deepEqual([h.hp,h.mp],[1000,100])
})

test('actual Classic simulation applies passive Slow on movement only and expires after leaving range',()=>{
  const s=createGame({rules:'classic',size:1,seed:33,slots:[
    {id:0,team:0,hero:'Hmkg'},{id:5,team:1,hero:'N022'}
  ]})
  s.units=s.units.filter(u=>u.kind==='hero').sort((a,b)=>a.team-b.team)
  const [victim,h]=s.units
  Object.assign(victim,{x:0,y:-1952,mode:'stop',speed:300,facing:Math.PI})
  Object.assign(h,{x:580,y:-1952,mode:'stop',skillLevels:[0,0,4,0]})
  const mp=h.mp
  assert.ok(command(s,h.slot,{type:'cast',index:2}))
  assert.equal(h.mp,mp)
  step(s,.05)
  assert.deepEqual(victim.fx25,{speed:-.25})
  command(s,victim.slot,{type:'move',x:-400,y:victim.y})
  step(s,.4)
  assert.ok(Math.abs(victim.x+90)<1,'x='+victim.x)
  step(s,1.2)
  assert.equal(victim.fx25,undefined)
})
