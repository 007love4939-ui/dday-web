import test from 'node:test'
import assert from 'node:assert/strict'
import {playerEffects} from '../public/playerHud.js'

test('Player effects compare durations and deadlines against the correct clock',()=>{
  const hero={hp:200,slow:1.25,shield:300,shieldUntil:93.05,gearHaste:.4,silenceUntil:90}
  assert.deepEqual(playerEffects(hero,90),[
    {label:'Chậm',seconds:2,bad:true},
    {label:'Khiên',seconds:4,bad:false},
    {label:'Tăng tốc',seconds:1,bad:false}
  ])
  assert.ok(!playerEffects({...hero,shield:0},90).some(e=>e.label==='Khiên'))
  assert.ok(!playerEffects(hero,94).some(e=>e.label==='Khiên'))
  assert.deepEqual(playerEffects({...hero,hp:0},90),[])
})

test('Control effects take priority without showing the underlying stun twice',()=>{
  const h={hp:500,stun:1.2,hexUntil:33,slow:.3,aura:.9,magicUntil:36,shieldUntil:41,shield:100}
  assert.deepEqual(playerEffects(h,32).map(e=>e.label),['Hóa thú','Chậm','Miễn phép','Khiên','Hào quang'])
  assert.equal(playerEffects(h,34)[0].label,'Choáng')
})
