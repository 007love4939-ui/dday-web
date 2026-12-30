import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,command,step} from '../public/sim.js'
import {timing} from '../public/attackTiming19.js'
import {walkable} from '../public/world.js'

function fixture(rules='classic'){
  const s=createGame({rules,size:1,seed:5,slots:[
    {id:0,team:0,hero:'Hmkg'},{id:5,team:1,hero:'Otcc'}]})
  s.units=s.units.filter(u=>u.kind==='hero')
  const [a,b]=s.units
  // An ally stays in the path without triggering guard pursuit on arrival.
  Object.assign(a,{x:-160,y:-1952,facing:0,mode:'stop'})
  b.team=a.team
  Object.assign(b,{x:0,y:-1952,mode:'stop'})
  assert.equal(command(s,0,{type:'move',x:240,y:-1952}),undefined)
  return {s,a,b}
}
test('Classic passes a ground unit without displacing it or losing the route',()=>{
  const {s,a,b}=fixture()
  assert.equal(timing.Hmkg[9],32)
  const clone=JSON.parse(JSON.stringify(s))
  let maxDrift=0,minDistance=Infinity
  for(let i=0;i<44;i++){
    step(s,.05)
    assert.ok(walkable(a.x,a.y))
    assert.deepEqual([b.x,b.y],[0,-1952])
    maxDrift=Math.max(maxDrift,Math.abs(a.y-b.y))
    minDistance=Math.min(minDistance,Math.hypot(a.x-b.x,a.y-b.y))
  }
  assert.ok(maxDrift>40 && minDistance>40,[maxDrift,minDistance].join(' '))
  assert.deepEqual([a.x,a.y],[240,-1952])
  step(clone,2.2)
  assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(clone)))
})
test('Wind Walk ignores ground units, and Fast keeps direct movement',()=>{
  for(const rule of ['classic','fast']){
    const {s,a,b}=fixture(rule)
    if(rule==='classic')Object.assign(a,{windSpeed:.1,cloakUntil:2})
    step(s,.55)
    assert.equal(a.y,b.y)
    assert.ok(a.x>0)
  }
})
