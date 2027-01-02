import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,migrateGame} from '../public/sim.js'
import {teamView,seenBy} from '../public/vision22.js'
import {recorder,player} from '../public/replay24.js'
import {rank36,sourceScale36,modelScale36} from '../public/unitScale36.js'
import {posts,concealed36} from '../public/guardPosts36.js'
import {unitRows} from '../public/classicUnits19.js'

const guards=s=>s.units.filter(u=>u.commander)
const match=(team=0,fog=true)=>createGame({rules:'classic',size:1,seed:11,fog,
 slots:[{id:team?0:5,team:1-team,hero:team?'Hmkg':'Uear'}]})
function isolated(team,fog=true){
 const s=match(team,fog),g=guards(s)[team],h=s.units.find(u=>u.kind==='hero')
 s.units=[g,h]
 Object.assign(h,{x:g.x+(team?-580:580),y:g.y,mode:'stop',hp:10000,maxHp:10000})
 return {s,g,h}
}
test('V36 uses the map code for scale and rank even when models are shared',()=>{
 const member={kind:'creep',code:'earc',mapCode:'earc',regular:true}
 assert.equal(sourceScale36(member),1)
 for(const [code,k] of Object.entries({e001:1.3,h005:1.4,u002:1.4,u004:1.2,n00B:2.15})){
   const captain={...member,mapCode:code}
   assert.equal(sourceScale36(captain),k)
   assert.equal(rank36(captain),'leader')
 }
 assert.equal(rank36({...member,special:true}),'special')
 assert.equal(rank36({...member,boss:true}),'boss')
 for(const u of [{...member,owner:1},{...member,worker:true},{...member,kind:'hero'},{...member,dummy:true}])
   assert.equal(sourceScale36(u),undefined)
 for(const [c,x] of Object.entries(modelScale36)){
   assert.ok(x>0&&x<=3.2)
   assert.ok(unitRows[c]||['Huth','Utic','ndrk','ndrz'].includes(c),c)
 }
 const s=match()
 step(s,60.05)
 for(const c of ['h005','u002']){
   const u=s.units.find(a=>a.mapCode===c)
   assert.equal(rank36(u),'leader')
   assert.equal(sourceScale36(u),1.4)
 }
})
test('V36 spawns map commanders only at active fountains without adding player slots',()=>{
 for(const [rules,count] of [['classic',2],['custom',2],['fast',2],['survival',1],['training',0]]){
   const s=createGame({rules,size:1,seed:36})
   assert.equal(guards(s).length,count)
   for(const g of guards(s)){
     const t=g.team,p=posts[t]
     assert.deepEqual([g.x,g.y,g.facing,g.mapCode],[p.x,p.y,p.facing,t?'Utic':'Huth'])
     assert.deepEqual([g.level,g.range,g.acquisition,g.maxHp,g.attackType,g.armorType],[25,550,750,7800,'chaos','hero'])
     assert.deepEqual(g.items,['nspi','gemt'])
     assert.ok(g.magicUntil>5000)
     assert.equal(sourceScale36(g),t?1.5:1.9)
     assert.equal(g.slot,undefined)
     assert.equal(rank36(g),'commander')
   }
 }
})
for(const team of [0,1]){
 test('V36 post '+team+' attacks at range, stays on the ledge and returns to guard',()=>{
   const {s,g,h}=isolated(team),p=posts[team]
   step(s,.45)
   assert.equal(g.target,h.id)
   assert.ok(Math.abs(g.x-p.x)>0&&Math.abs(g.x-p.x)<=Math.abs(p.front-p.x))
   assert.ok(s.projectiles.some(a=>a.source===g.id&&a.speed===1500))
   step(s,.8)
   assert.ok(h.hp<10000)
   h.x=0
   step(s,1.25)
   assert.deepEqual([g.x,g.y,g.target,g.facing],[p.x,p.y,0,p.facing])
   h.x=p.x+(team?-718:718)
   step(s,2)
   assert.ok(Math.abs(g.x-p.x)<=Math.abs(p.front-p.x)+.001)
   assert.ok(!s.projectiles.some(a=>a.source===g.id))
   g.hp-=900
   const before=g.hp
   step(s,1)
   assert.ok(Math.abs(g.hp-before-g.maxHp*.02-g.hpRegen)<.001)
 })
 test('V36 gem reveals nearby threats only for the defending team and while alive '+team,()=>{
   const {s,g,h}=isolated(team)
   h.cloakUntil=10
   assert.equal(concealed36(s,team,h),false)
   assert.ok(seenBy(s,team,h))
   assert.ok(teamView(s,team).units.some(u=>u.id===h.id))
   step(s,1.35)
   assert.ok(h.hp<h.maxHp&&h.cloakUntil>s.time)
   h.x=0
   assert.ok(concealed36(s,team,h))
   h.x=g.x+(team?-490:490)
   g.hp=0
   assert.ok(concealed36(s,team,h))
   assert.ok(!teamView(s,team).units.some(u=>u.id===h.id))
 })
}
test('V36 new commanders appear only at the resume point in an older solo replay',()=>{
 const s=match(1,false)
 s.units=s.units.filter(u=>!u.commander)
 s.uid-=2
 delete s.commanders36
 const old=recorder(s,0)
 for(let i=0;i<10;i++){step(s,.05);old.tick()}
 const record=old.capture()
 migrateGame(s)
 migrateGame(s)
 assert.equal(guards(s).length,2)
 assert.equal(new Set(s.units.map(u=>u.id)).size,s.units.length)
 const rec=recorder(s,0,record)
 for(let i=0;i<20;i++){step(s,.05);rec.tick()}
 const watch=player(rec.capture())
 assert.equal(guards(watch.seek(9)).length,0)
 assert.equal(guards(watch.seek(10)).length,2)
 assert.deepEqual(guards(watch.seek(30)),guards(s))
 assert.equal(guards(watch.seek(0)).length,0)
 assert.equal(guards(watch.seek(30)).length,2)
})

test('V36 detection ends beyond 1100 and still requires normal vision with fog on',()=>{
 const {s,g,h}=isolated(0)
 h.cloakUntil=5
 h.x=g.x+1100
 assert.equal(concealed36(s,0,h),false)
 assert.equal(seenBy(s,0,h),false)
 h.x+=.01
 assert.equal(concealed36(s,0,h),true)
})
test('V36 ground defenders keep their original post when struck and do not respawn on load',()=>{
 const {s,g,h}=isolated(1,false)
 h.x=g.x-490
 h.range=600
 h.damage=500000
 h.attackFactor=.25
 h.mode='attack'
 h.target=g.id
 step(s,2.5)
 assert.ok(g.hp<=0)
 // The plateau permits an uphill miss. Death and corpse removal are separate.
 assert.ok(g.removeAt<=s.time+.85)
 step(s,.9)
 assert.ok(!s.units.some(a=>a.id===g.id))
 migrateGame(s)
 assert.equal(guards(s).length,0)
})
