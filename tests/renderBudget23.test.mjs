import test from 'node:test'
import assert from 'node:assert/strict'
import {createBudget23, resolution23, culled23} from '../public/renderBudget23.js'
const run=(budget,fps,seconds)=>{for(let i=0;i<fps*seconds;i++)budget.sample(1/fps)}

test('Automatic quality ignores short stalls and recovers only after sustained headroom',()=>{
  const budget=createBudget23(false,8)
  assert.equal(budget.level,'high')
  run(budget,21,1)
  budget.sample(1.5)
  run(budget,21,1)
  assert.equal(budget.level,'high')
  run(budget,21,2)
  assert.equal(budget.level,'medium')
  run(budget,21,3)
  assert.ok(budget.scale<1)
  run(budget,21,15)
  assert.equal(budget.level,'low')
  assert.equal(budget.scale,.64)
  assert.equal(budget.fps,21)
  run(budget,60,4)
  assert.equal(budget.level,'low')
  run(budget,60,65)
  assert.equal(budget.level,'high')
  assert.equal(budget.scale,1)
  assert.ok(budget.shifts>=8)
})

test('Manual overrides remain fixed, automatic mode respects phone and memory limits',()=>{
  const mobile=createBudget23(true,8)
  assert.equal(mobile.level,'medium')
  run(mobile,120,9)
  assert.equal(mobile.level,'medium')
  const limited=createBudget23(false,2)
  assert.equal(limited.level,'low')
  limited.set('ultra')
  run(limited,12,21)
  assert.equal(limited.level,'ultra')
  assert.equal(limited.scale,1)
  assert.equal(limited.shifts,0)
  limited.set('wrong')
  assert.equal(limited.mode,'auto')
  assert.equal(limited.level,'low')
})

test('Downscaling affects world resolution and preserves HUD and targeting coordinates',()=>{
  for(const q of ['low','medium','high','ultra']){
    const full=resolution23(1080,2400,3,q,1),low=resolution23(1080,2400,3,q,.64)
    assert.equal(full.hud,low.hud)
    assert.equal(low.world,full.world*.64)
    assert.deepEqual(low,resolution23(2400,1080,3,q,.64))
  }
  assert.equal(resolution23(1200,680,2,'ultra',1).shadow,2048)
  assert.equal(resolution23(1200,680,2,'low',1).shadow,0)
})

test('Culling allows for buildings, lift and giant models outside the ground viewport',()=>{
  const check=(x,y,kind,formScale)=>culled23({x,y},800,480,.5,{kind,formScale})
  assert.equal(check(900,500,'hero'),false)
  assert.equal(check(400,755,'base'),false)
  assert.equal(check(400,755,'creep'),true)
  assert.equal(check(-280,170,'hero',2),false)
  assert.equal(check(-2200,170,'hero',2),true)
  assert.equal(check(120,190,'creep'),false)
})
