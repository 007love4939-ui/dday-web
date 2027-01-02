import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixture,force,simulateAll} from '../qa/fixture39.mjs'
import {command,createGame,step} from '../public/sim.js'
import {groves} from '../public/terrainData.js'
import {troops39 as t,spells39 as d,waveCodes39 as w} from '../public/creepData39.js'
import {initTroop39,unlocked39,labels39,hit39,power39,defend39,autoOrder,arrow39,clearHarm39} from '../public/creepSkills39.js'
import {teamView} from '../public/vision22.js'
import {goods30} from '../public/marketData30.js'
import {classicDamageFactor} from '../public/events19.js'
const copy=s=>JSON.parse(JSON.stringify(s))
const fake={proc:()=>true,damage:(u,v,n)=>{v.hp-=n},emit(){},physical:(u,v,n)=>{v.hp-=n}}
test('39 map overrides, inherited spells, hires, research, timing and costs',()=>{
 assert.equal(w.length,80)
 assert.equal(new Set(w).size,80)
 assert.equal(Object.keys(t).length,128)
 for(const k of [...w,...Object.keys(goods30).filter(k=>goods30[k].unit)])assert.ok(t[k],k)
 for(const [id,a] of Object.entries(t)){
   for(const k of [...a.skills,...a.learn||[]]){
     assert.ok(labels39[k]&&d[k],id+' '+k)
     assert.ok([d[k].cost,d[k].cd,a.castPoint,a.backswing].every(n=>Number.isFinite(n)&&n>=0),id)
   }
 }
 assert.deepEqual(t.u007.skills,[])
 assert.deepEqual(t.n00G.skills,['ACcr'])
 assert.deepEqual(t.n00W.skills,['Aslo','ACba','AChv'])
 assert.equal(unlocked39({team:1},'Aap1'),false)
 assert.equal(unlocked39({team:1,hired:true},'Aap1'),true)
 assert.equal(unlocked39({team:0},'Adef'),false)
 assert.equal(unlocked39({team:0},'ACen'),true)
 assert.equal(t.n00E.mana,0)
 assert.equal(t.n00W.auto,'Aslo')
})
test('39 exercise every unlocked active with suitable targets and injected MP',()=>{
 const {err,seen}=simulateAll()
 assert.deepEqual(err,[])
 for(const k of autoOrder.filter(k=>unlocked39({team:0},k)))assert.ok(seen.has(k),k)
 for(const k of ['A042','A044','Awrg','Asds','ACsa','ACcw'])assert.ok(seen.has(k),k)
})
test('39 cast point, target lock, interruption, no early resource charge, deterministic resume',()=>{
 const {s,caster:u,enemy:v,add}=fixture('h00J')
 step(s,.1)
 assert.equal(u.order39.target,v.id)
 assert.equal(u.mp,t.h00J.initial)
 const other=add('hfoo',1,25,{mode:'stop'})
 const twin=copy(s)
 step(s,.3);step(twin,.3)
 assert.deepEqual(copy(s),copy(twin))
 assert.ok(v.stun>13&&other.stun===0)
 assert.equal(u.ready39.T00N,121.35)
 assert.equal(u.mp,t.h00J.initial-d.T00N.cost)
 const saved=copy(s)
 step(s,4);step(saved,4)
 assert.deepEqual(copy(s),copy(saved))
 assert.equal(u.ready39.T00N,121.35)
 for(const status of [{stun:1},{hexUntil:4},{silenceUntil:5},{mp:0},{mode:'stop'}]){
   const b=fixture('h00J')
   step(b.s,.1);Object.assign(b.caster,status)
   const before=b.caster.mp
   step(b.s,.3)
   assert.equal(b.caster.mp,before)
   assert.equal(b.caster.ready39,undefined)
 }
})
test('39 nearest legal target, disallowed invulnerable, hidden, magic immune, dead or escaped units',()=>{
 for(const change of [{hp:0},{x:2400},{cloakUntil:9},{invulnerable:true},{magicUntil:5}]){
   const {s,caster,enemy}=fixture('h00J')
   step(s,.1);Object.assign(enemy,change);step(s,.3)
   assert.equal(caster.last39,undefined)
 }
})
test('39 healing, same aura does not stack, cooldown expires separately from slow',()=>{
 const {s,caster:u,enemy:v,ally:a,add}=fixture('n00W')
 add('n00W',0,-125,{mode:'stop'})
 step(s,.6)
 assert.equal(u.fx25.brilliance,1)
 assert.equal(a.hp,1715)
 assert.equal(u.ready39.AChv,10.55)
 step(s,2)
 assert.ok(v.slow>55)
 assert.equal(u.ready39.AChv,10.55)
 assert.ok(u.ready39.Aslo>2)
 step(s,6.7)
 assert.equal(a.hp,1715)
 step(s,2)
 assert.equal(a.hp,1930)
})
test('39 devour, serialization, ongoing damage, release, no hero targets',()=>{
 const {s,caster:u,enemy:v}=fixture('ngrd')
 step(s,1.1)
 assert.ok(!s.units.includes(v)&&u.full39===v.id)
 const twin=copy(s)
 step(s,2);step(twin,2)
 assert.deepEqual(copy(s),copy(twin))
 assert.equal(v.hp,4990)
 u.hp=0
 step(s,.05)
 assert.ok(s.units.includes(v))
 assert.equal(s.gulps39.length,0)
 const z=fixture('n018')
 z.enemy.x=7000
 z.s.units[1].x=50
 step(z.s,2)
 assert.equal(z.caster.full39,undefined)
})
test('39 melee thorns, venom, cleave, arrows, crit, evasion and magic immunity',()=>{
 const {s,caster:u,enemy:v,add}=fixture('n018')
 hit39(s,u,v,10,10,null,fake)
 assert.equal(v.dots39.Aspo.n,15)
 assert.equal(v.moveSlow,.5)
 const r=add('ntrd',1,100,{mode:'stop'})
 hit39(s,u,r,100,100,null,fake)
 assert.equal(u.hp,4970)
 const b=add('nbdo',1,450)
 assert.ok(defend39(s,u,b,fake))
 assert.equal(classicDamageFactor(u,b,true),0)
 assert.equal(classicDamageFactor({attackType:'magic'},b),0)
 const h=add('zhyd',0,12)
 assert.equal(power39(s,h,v,50,null,fake),100)
 const attacker=add('nfgb',0,10)
 hit39(s,attacker,v,100,100,null,fake)
 assert.equal(r.hp,4975)
 const f=add('n00A',0,5)
 const arrow=arrow39(s,f,v)
 assert.equal(f.mp,t.n00A.initial-5)
 hit39(s,f,v,20,20,arrow,fake)
 assert.ok(v.control25.some(e=>e.key==='ACcw'))
 f.mp=0
 assert.equal(arrow39(s,f,v),undefined)
})
test('39 summon duration, child identity, split on death and Doom spawn',()=>{
 const {s,caster:u}=fixture('n00H')
 step(s,.65)
 const child=s.units.find(a=>a.mapCode==='ninf')
 assert.ok(child.spawn39&&child.spellImmune39)
 assert.equal(child.expires,361.55)
 assert.equal(u.ready39.ANin,181.55)
 const b=fixture('h00J')
 Object.assign(b.enemy,{mapCode:'nnws',hp:50})
 initTroop39(b.s,b.enemy)
 step(b.s,.4)
 assert.equal(b.s.units.filter(x=>x.mapCode==='nspd').length,2)
 const a=fixture('Nmag')
 a.enemy.hp=35
 a.caster.attackAt=30
 step(a.s,1.6)
 assert.equal(a.s.units.filter(x=>x.mapCode==='nba2').length,1)
})
test('39 channel interruption, mana flare and dispel',()=>{
 const {s,caster:u,ally:a}=fixture('Ecen')
 step(s,1.4)
 assert.equal(u.channel39.k,'AEtq')
 assert.equal(a.hp,1550)
 u.stun=2
 step(s,1.1)
 assert.equal(u.channel39,undefined)
 assert.equal(a.hp,1550)
 const z=fixture('e00D')
 const g=z.add('n00G',1,90)
 g.attackAt=10
 z.ally.x=-600
 step(z.s,1.15)
 assert.ok(g.hp<=4910)
 assert.equal(z.caster.fx25.penalty,.5)
 clearHarm39(z.caster)
 assert.ok(!z.caster.fx25?.penalty)
})
test('39 fog hides cargo, enemy orders and sources, alternate rules keep their old combat',()=>{
 const {s,caster,enemy}=fixture('h00J')
 step(s,.1)
 s.fog=true
 const view=teamView(s,1)
 assert.ok(view.units.some(v=>v.id===caster.id))
 assert.equal(view.units.find(v=>v.id===caster.id).order39,undefined)
 assert.equal(caster.order39.target,enemy.id)
 const x={kind:'creep',team:1,code:'n00U'}
 initTroop39({rules:'fast'},x)
 assert.equal(x.troop39,undefined)
})
test('39 wagon pickup and release, zeppelin transport and automatic sapper',()=>{
 const a=fixture('umtw')
 a.s.corpses30=[{x:1,y:-1952,id:314,until:25,organic39:true,code:'hfoo'}]
 step(a.s,.1)
 assert.equal(a.caster.bodies39.length,1)
 const b=fixture('nC09')
 b.enemy.x=1800
 b.ally.mode='lane'
 b.caster.mode='lane'
 step(b.s,.1)
 assert.equal(b.caster.cargo39.length,1)
 assert.ok(!b.s.units.includes(b.ally))
 b.enemy.x=235
 step(b.s,.3)
 assert.ok(b.s.units.includes(b.ally))
 const c=fixture('n01R')
 step(c.s,.05)
 assert.equal(c.enemy.hp,4400)
 assert.equal(c.caster.hp,0)
})

test('39 buy every neutral group in Classic, assign by rawcode, never borrow parent model spells',()=>{
 const s=createGame({rules:'classic',seed:77,size:1,slots:[{id:0,hero:'Hmkg',team:0},{id:5,hero:'Ulic',team:1}]})
 for(const h of s.units.filter(u=>u.kind==='hero'))Object.assign(h,{gold:90000,wood:900})
 for(const [slot,item,code] of [[0,'I004','n00E'],[0,'I006','n00H'],[0,'I005','n00G'],[5,'I00A','u006'],[5,'I00E','n00J'],[5,'I00D','u007']]){
   command(s,slot,{type:'classicShop',op:'buy',item})
   const group=s.units.filter(u=>u.mapCode===code&&u.team===2&&u.hired)
   assert.equal(group.length,3,item)
   for(const u of group){
     assert.equal(u.troop39,code)
     assert.equal(u.mp,t[code].initial)
     assert.equal(!!u.spellImmune39,false)
   }
 }
 step(s,2)
 for(const u of s.units.filter(v=>v.troop39)){
   if(u.last39)assert.ok(t[u.mapCode].skills.includes(u.last39))
   if(u.mapCode==='u007')assert.equal(u.last39,undefined)
 }
})
test('39 enabled casts can actually spend their own starting mana, across all casters',()=>{
 let count=0
 for(const [code,row] of Object.entries(t)){
   for(const k of row.skills.concat(row.learn||[])){
     if(!autoOrder.includes(k))continue
     const {s,caster:u,enemy:v,ally:a}=fixture(code,0,...(k==='AEfn'?groves[0].slice(0,2):[]))
     if(!unlocked39(u,k)||row.initial<d[k].cost)continue
     if(k==='Amfl')v.maxMp=100
     if(['ACdm','ACde','Adsm','Adis'].includes(k)){v.spawn39=true;v.buff=3;a.slow=3}
     u.ready39=Object.fromEntries(autoOrder.filter(j=>j!==k).map(j=>[j,1000]))
     step(s,row.castPoint+.09)
     assert.equal(u.last39,k,code+' '+k)
     if(k!=='ACde')assert.equal(u.mp,row.initial-d[k].cost,code+' '+k)
     count++
   }
 }
 assert.ok(count>=40)
 console.log('initial MP cast pairs',count)
})
test('39 no free arrows, no casting without research, passive damage, aura, hiding, timed poison and attack debuff',()=>{
 const z=fixture('eshd')
 step(z.s,.05)
 assert.equal(arrow39(z.s,z.caster,z.enemy),undefined)
 assert.equal(z.caster.mp,0)
 const b=fixture('n00E',2)
 b.caster.attackAt=100
 step(b.s,1)
 assert.equal(b.caster.last39,'Absk')
 assert.equal(b.enemy.hp,4990)
 assert.equal(b.caster.mp,0)
 assert.ok(!b.caster.ready39.Ablo)
 const a=fixture('nbdo')
 step(a.s,.05)
 assert.equal(a.ally.fx25.armor,d.ACav.A)
 const h=fixture('zhyd')
 h.caster.mode='stop'
 step(h.s,2.1)
 assert.ok(h.caster.cloakUntil>h.s.time)
 arrow39(h.s,h.caster,h.enemy)
 assert.equal(h.caster.cloakUntil,0)
 const p=fixture('n018')
 p.caster.mode='stop'
 hit39(p.s,p.caster,p.enemy,10,10,null,fake)
 step(p.s,5.1)
 assert.equal(p.enemy.hp,5000-5*d.Aspo.A)
 assert.ok(!p.enemy.dots39)
 assert.ok(!p.enemy.slow)
})
test('39 cooldown resumes only at the individual deadline and cannot double-fire at a tick boundary',()=>{
 const {s,caster:u,enemy:v}=fixture('n00U')
 v.x=u.x+425
 u.attackAt=200
 step(s,1)
 assert.equal(u.last39,'ACtb')
 const deadline=u.ready39.ACtb
 assert.equal(deadline,9.55)
 const snapshot=copy(s)
 step(s,deadline-s.time-.01)
 assert.equal(u.ready39.ACtb,deadline)
 step(s,.01)
 assert.equal(u.ready39.ACtb,deadline)
 step(s,.8)
 assert.ok(u.ready39.ACtb>=deadline+d.ACtb.cd)
 const b=snapshot.units.find(v=>v.id===u.id)
 step(snapshot,deadline-snapshot.time-.01);step(snapshot,.01);step(snapshot,.8)
 assert.deepEqual(b.ready39,u.ready39)
})

test('39 final reinforcement pair arrives on all three roads at 3000s with empty ability lists',()=>{
 const s=createGame({rules:'classic',size:1,seed:123,slots:[{id:0,team:0,hero:'Hmkg'},{id:5,team:1,hero:'Ulic'}]})
 s.time=2999.9
 s.nextIncome=s.nextPulse=3000
 s.nextRegular=3100
 s.nextWave=3000
 s.phase=14
 s.special=14
 s.units=s.units.filter(v=>v.kind!=='creep')
 step(s,.05)
 assert.equal(s.units.filter(u=>['n02M','u00G'].includes(u.mapCode)).length,0)
 step(s,.1)
 for(const code of ['n02M','u00G']){
   const group=s.units.filter(u=>u.mapCode===code)
   assert.deepEqual(group.map(u=>u.lane).sort(),[0,1,2],code)
   for(const u of group){
     assert.equal(u.troop39,code)
     assert.equal(u.maxMp,5000)
     assert.equal(u.mp,5000)
     assert.equal(u.last39,undefined)
     assert.equal(u.order39,undefined)
     assert.deepEqual(t[code].skills,[])
   }
 }
})
