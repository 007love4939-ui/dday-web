import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,command,MODES} from '../public/sim.js'
import {walkable,BASES,LANES} from '../public/world.js'
import {findPath} from '../public/nav.js'
import {classicAtShop} from '../public/classicShop19.js'
import {inHeroHome} from '../public/heroSpawn27.js'
import {HEROES} from '../public/data.js'

const centers=[[-5280,-1792],[6128,-2176]]
const bounds=[[-5440,-1984,-5120,-1600],[5920,-2464,6336,-1888]]
const party=(size=5,rules='classic')=>createGame({size,rules,seed:33,slots:[0,1].flatMap(team=>
  HEROES.filter(u=>u.team===team).slice(0,size).map((def,i)=>({id:team*5+i,team,hero:def.id})))})
const heroes=s=>s.units.filter(u=>u.kind==='hero')
const coords=u=>[u.x,u.y]
function checkParty(s){
 for(const u of heroes(s)){
  const [left,bottom,right,top]=bounds[u.team]
  assert.ok(u.x>=left&&u.x<=right&&u.y>=bottom&&u.y<=top)
  assert.ok(walkable(u.x,u.y))
  assert.ok(classicAtShop(u))
  for(const v of heroes(s))if(v!==u)assert.ok(Math.hypot(u.x-v.x,u.y-v.y)>=112)
 }
}
test('Hero centers and spacing for both sides, every match size and regular ruleset',()=>{
 for(const rules of MODES.filter(r=>r!=='training'))for(const size of [1,2,3,5]){
  const s=party(size,rules)
  const sides=rules==='survival'?[0]:[0,1]
  assert.equal(heroes(s).length,size*sides.length)
  for(const team of sides){
   assert.deepEqual(coords(heroes(s).find(h=>h.team===team)),centers[team])
   assert.deepEqual(coords(s.units.find(u=>u.kind==='base'&&u.team===team)),BASES[team])
  }
  checkParty(s)
 }
})
test('Every hero can leave home for all lanes and buy and regenerate on either side',()=>{
 const s=party()
 for(const h of heroes(s)){
  for(const lane of LANES)assert.ok(findPath(h.x,h.y,...lane[h.team?lane.length-1:0]).length)
  assert.equal(command(s,h.slot,{type:'buy',item:'stwp'}),undefined)
  h.mp=0;h.hp=1
 }
 step(s,1)
 for(const h of heroes(s)){
  assert.ok(Math.abs(h.hp-(1+h.hpRegen+.02*h.maxHp))<.001)
  assert.ok(Math.abs(h.mp-(h.mpRegen+.02*h.maxMp))<.001)
  const other={...h,team:1-h.team}
  assert.ok(!inHeroHome(other)&&!classicAtShop(other))
  const remote={...h,x:0,y:-1952}
  assert.ok(!inHeroHome(remote)&&!classicAtShop(remote))
 }
})
test('Simultaneous normal respawns preserve seats, including after a JSON round trip',()=>{
 const s=party(),original=heroes(s).map(coords)
 for(const h of heroes(s))Object.assign(h,{hp:0,mp:0,x:0,y:-1952,respawn:.1})
 const restored=JSON.parse(JSON.stringify(s))
 for(const game of [s,restored]){
  step(game,.05)
  assert.ok(heroes(game).every(h=>!h.hp))
  step(game,.05)
  checkParty(game)
  assert.deepEqual(heroes(game).map(coords),original)
  for(const h of heroes(game))assert.ok(h.hp===h.maxHp&&h.mp===h.maxMp&&h.spawnUntil>game.time)
 }
})
test('A waiting ally keeps the center, respawning teammate gets a free spot in the same area',()=>{
 const s=party()
 for(const team of [0,1]){
  const [a,b]=heroes(s).filter(h=>h.team===team)
  Object.assign(b,{x:a.x,y:a.y})
  Object.assign(a,{x:0,y:0,hp:0,respawn:.05})
 }
 step(s,.05)
 checkParty(s)
 for(const team of [0,1])assert.deepEqual(coords(heroes(s).filter(h=>h.team===team)[1]),centers[team])
})
test('Training stays at mid and classic Reincarnation restores in place',()=>{
 const training=party(1,'training')
 const mid=[[-265,-1952],[265,-1952]]
 assert.deepEqual(heroes(training).map(coords),mid)
 for(const h of heroes(training))Object.assign(h,{x:300,y:500,hp:0,respawn:.05,dummy:true})
 step(training,.05)
 assert.deepEqual(heroes(training).map(coords),mid)
 const s=party(1)
 const h=heroes(s)[0]
 Object.assign(h,{x:157,y:-1920,hp:0,respawn:.05,rebirthHere:true})
 step(s,.05)
 assert.deepEqual(coords(h),[157,-1920])
 assert.ok(h.hp>0&&!h.rebirthHere)
})
