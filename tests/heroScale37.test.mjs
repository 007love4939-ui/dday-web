import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {HEROES} from '../public/data.js'
import {codes} from '../public/assets/models/index.js'
import {heroScale37} from '../public/heroScale37.js'
import {sourceScale36} from '../public/unitScale36.js'
import {createGame,step} from '../public/sim.js'

test('V37 all playable units and their mirror images use map scales on native meshes',()=>{
  assert.equal(HEROES.length,78)
  assert.deepEqual(Object.keys(heroScale37).sort(),HEROES.map(h=>h.id).sort())
  for(const {id:code} of HEROES){
    assert.ok(codes.has(code),code)
    const data=readFileSync(new URL('../public/assets/models/'+code+'.bin',import.meta.url))
    const info=JSON.parse(data.toString('utf8',4,data.readUInt32LE(0)))
    const scale=sourceScale36({kind:'hero',code})
    assert.ok(scale>0&&scale<=3&&info.height>0&&info.width>0,code)
    assert.equal(sourceScale36({kind:'creep',code,owner:1,illusion:true}),scale)
    assert.equal(sourceScale36({kind:'creep',code,owner:1}),undefined)
  }
})
test('V37 explicit overrides, parent defaults, and shared commander models stay distinct',()=>{
  for(const [code,expected] of Object.entries({Hmkg:1.15,E004:.8,H00E:2.1,H00C:.85,Nman:1,U005:1.4,H001:1.1,E008:1,Eevi:.9})){
    assert.equal(sourceScale36({kind:'hero',code}),expected,code)
  }
  assert.equal(sourceScale36({kind:'hero',code:'missing'}),undefined)
  const s=createGame({rules:'classic',size:1,slots:[{id:0,team:0,hero:'Hpal'},{id:5,team:1,hero:'U001'}]})
  step(s,.05)
  for(const [code,hero,guard] of [['Hpal',1.2,1.9],['U001',1.4,1.5]]){
    const units=s.units.filter(u=>u.code===code)
    assert.equal(sourceScale36(units.find(u=>u.kind==='hero')),hero)
    assert.equal(sourceScale36(units.find(u=>u.commander)),guard)
  }
})
