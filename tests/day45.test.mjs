import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,command} from '../public/sim.js'
import {sight,seenBy,teamView,botView} from '../public/vision22.js'
import {cliff45,hour45,night45,uphill45,light45} from '../public/day45.js'
import {ranges45} from '../public/fields45.js'
import {combat} from '../public/heroData19.js'
import {classicAttack,classicProjectiles} from '../public/classicAttack19.js'
import {walkable} from '../public/world.js'
const duel=()=>{
 const s=createGame({rules:'classic',size:1,fog:true,seed:135,slots:[{id:0,team:0,hero:'Hmkg'},{id:5,team:1,hero:'Udre'}]})
 s.units=s.units.filter(u=>u.kind==='hero')
 const [h,b]=s.units
 Object.assign(h,{x:0,y:-1952,mode:'stop',facing:0})
 Object.assign(b,{x:1200,y:-1952,mode:'stop'})
 return {s,h,b}
}
test('45 full hero roster, command posts and towers use day and night data in Classic only',()=>{
 assert.equal(Object.keys(combat).length,78)
 for(const code in combat)assert.equal(ranges45[code]?.length,2,code)
 const {s,h}=duel(),t={kind:'tower',code:'hgtw'},p={kind:'hero',mapCode:'Utic',code:'U001',commander:true}
 assert.deepEqual([h,t,p].map(u=>sight(u,s)),[1800,1600,1000])
 s.time=160
 assert.deepEqual([h,t,p].map(u=>sight(u,s)),[800,800,900])
 s.rules='fast'
 assert.equal(sight(h,s),1500)
 assert.equal(light45(s),1)
})
test('45 the same dusk, frozen sun and dawn apply to target orders, snapshot, bot and fog',()=>{
 const {s,h,b}=duel()
 for(const [time,delay,visible] of [[159.95,0,true],[160,0,false],[175,20,true],[180,20,false],[419.95,20,false],[420,20,true]]){
  Object.assign(s,{time,dayDelay41:delay})
  assert.equal(seenBy(s,0,b),visible)
  const view=teamView(s,0)
  assert.equal(night45(view),!visible)
  assert.equal(hour45(view),hour45(s))
  assert.equal(view.units.some(u=>u.id===b.id),visible)
  assert.equal(botView(s,0).units.includes(b),visible)
  assert.equal(command(s,h.slot,{type:'attack',target:b.id})===undefined,visible)
 }
 assert.equal(light45({...s,time:180}),.5)
 assert.equal(light45({...s,time:240}),0)
 assert.equal(light45({...s,time:480}),1)
})
test('45 an allied scout relays night vision until death',()=>{
 const {s,b}=duel()
 s.time=192
 const scout={kind:'creep',id:999,code:'hfoo',team:0,x:850,y:b.y,hp:100,sight39:800}
 s.units.push(scout)
 assert(seenBy(s,0,b))
 scout.hp=0
 assert(!seenBy(s,0,b))
})
test('45 uphill is determined by W3E and the release roll is deterministic, only ranged ground shots qualify',()=>{
 const {s,h,b}=duel()
 Object.assign(h,{range:600,x:-3052,y:-3520})
 Object.assign(b,{x:-3052,y:-3072})
 assert(walkable(h.x,h.y)&&walkable(b.x,b.y))
 assert.deepEqual([cliff45(h.x,h.y),cliff45(b.x,b.y)],[0,2])
 const copy=structuredClone(h)
 let misses=0
 for(let i=0;i<1200;i++){
  const roll=uphill45(s,h,b)
  assert.equal(roll,uphill45(s,copy,b))
  misses+=Number(roll)
 }
 assert(misses>245&&misses<355,'miss count '+misses)
 for(const actor of [{...h,flying:true},{...h,range:150},{...h,y:b.y}]){
  for(let i=0;i<40;i++)assert.equal(uphill45(s,actor,b),false)
 }
})
function shoot(code,offset,up=false){
 const {s,h,b}=duel()
 Object.assign(h,{code,range:600,attackAt:0,castAt:0,facing:up?Math.PI/2:0,windup:{releaseAt:0,target:b.id,nextAt:2}})
 Object.assign(b,{x:450,spawnUntil:0})
 if(up){
  Object.assign(h,{x:-3052,y:-3520})
  Object.assign(b,{x:-3052,y:-3072})
  while(!uphill45(s,{...h},b))s.seed++
 }
 const emit=(g,kind,v,text,u,extra)=>g.events.push({kind,text,...extra})
 const hit=(g,u,v,amount)=>{v.hp-=amount}
 classicAttack(s,h,b,.05,2,()=>93,hit,emit)
 b.y+=offset
 const copy=JSON.parse(JSON.stringify(s))
 for(const g of [s,copy]){
  for(let i=1;i<=30;i++){
   g.time=i*.05
   classicProjectiles(g,.05,new Map(g.units.map(u=>[u.id,u])),hit,emit)
  }
 }
 assert.deepEqual(JSON.parse(JSON.stringify(s)),copy)
 assert.equal(s.projectiles.length,0)
 return [b.maxHp-b.hp,s.events.find(e=>e.kind==='miss')?.reason45]
}
test('45 homing tracks movement, straight arrows allow a sidestep and a small step still hits',()=>{
 assert.deepEqual(shoot('Hamg',155),[93,undefined])
 assert.deepEqual(shoot('Otcc',155),[0,'dodge'])
 assert.deepEqual(shoot('Otcc',12),[93,undefined])
})
test('45 uphill miss survives save during actual flight without damage or on-hit effects',()=>{
 assert.deepEqual(shoot('Hamg',0,true),[0,'cliff'])
})
test('45 classic flying units can cross ground obstacles, ground units preserve pathing',()=>{
 const {s,h}=duel()
 let pair
 for(let y=-3600;y<=-1400&&!pair;y+=32)for(let x=-3500;x<1200;x+=32){
  if(walkable(x,y)&&!walkable(x+128,y)&&walkable(x+384,y)){pair={x,y};break}
 }
 assert(pair)
 Object.assign(h,pair,{speed:320,mode:'move',flying:true,goal:{x:pair.x+384,y:pair.y}})
 const ground=structuredClone(s)
 ground.units[0].flying=false
 step(s,.4);step(ground,.4)
 assert.equal(Math.round(h.x),pair.x+128)
 assert.equal(h.y,pair.y)
 assert(walkable(ground.units[0].x,ground.units[0].y))
 step(s,1)
 assert.equal(Math.round(h.x),pair.x+384)
})
