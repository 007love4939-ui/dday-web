import {test} from 'node:test'
import assert from 'node:assert/strict'
import {steerClassic} from '../public/classicMove19.js'
import {createGame,step} from '../public/sim.js'
import {LANES} from '../public/world.js'

test('45 crowded final steps always reduce distance to a waypoint',()=>{
 const u={x:0,y:-1952,kind:'creep',mapCode:'hfoo',hp:100},v={...u,x:14}
 const s={time:0,units:[u,v]}
 for(const length of [8,14,20,24]){
  for(const ratio of [1.001,1.05,1.18,1.19,1.35,1.8,2,4]){
   u.x=0;u.y=-1952
   const d=ratio*length,next={x:d,y:u.y}
   if(!steerClassic(s,u,next,length,d))continue
   assert.ok(Math.hypot(u.x-next.x,u.y-next.y)<d-.1*length,'stuck at '+ratio+' steps')
   assert.ok(Math.abs(Math.hypot(u.x,u.y+1952)-length)<1e-6)
  }
 }
})
test('45 crowded lane units pass the bottom turn in both directions and after reload',()=>{
 for(const team of [0,1]){
  const s=createGame({rules:'classic',size:1,seed:123,slots:[],fog:false})
  step(s,60.05)
  const member=s.units.find(u=>u.team===team&&u.kind==='creep'&&u.regular&&u.speed>0)
  assert.ok(member)
  const [x,y]=LANES[2][1],sign=team?-1:1,waypoint=team?LANES[2].length-2:1
  s.units=Array.from({length:32},(_,i)=>({...member,id:++s.uid,x:x-sign*(17+5*(i%4)),y:y+(i%8-4)*4,formation:0,lane:2,waypoint,route:[{x,y}],target:0,facing:team?Math.PI:0,mode:'lane'}))
  const saved=JSON.parse(JSON.stringify(s))
  for(const state of [s,saved]){
   step(state,2)
   assert.equal(state.units.length,32)
   for(const u of state.units)assert.ok(u.waypoint>waypoint,'unit '+u.id+' did not clear the turn')
  }
  assert.deepEqual(s.units.map(u=>[u.x,u.y]),saved.units.map(u=>[u.x,u.y]))
 }
})
