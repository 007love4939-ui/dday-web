import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawAura} from '../public/effects.js'

test('Close zoom past a protected barracks never sends a negative radius to Canvas',()=>{
  const ovals=[]
  let depth=0
  const ctx={
    save(){depth++},restore(){depth--},
    translate(){},scale(){},beginPath(){},arc(){},stroke(){},setLineDash(){},
    ellipse(x,y,rx,ry){
      assert.ok(rx>=0 && ry>=0,'Canvas rejects negative radii')
      ovals.push([rx,ry])
    }
  }
  const a={x:489,y:1052,radius:82,u:{kind:'tower',code:'hbar',team:0,invulnerable:true}}
  // Projected height of the lower light barracks seen from the middle lane.
  for(const tall of [-2.602698276520414,0]){
    drawAura(ctx,{...a,tall},false,225)
    assert.equal(depth,0)
    assert.equal(ovals.length,0)
  }
  drawAura(ctx,{...a,tall:100},false,226)
  assert.deepEqual(ovals,[[82*1.38,67]])
  assert.equal(depth,0)
})
