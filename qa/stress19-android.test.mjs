import test from 'node:test'
import assert from 'node:assert/strict'
import {argumentsFor,gfx,thermal,memory,battery,interval,summary} from '../tools/stress19-android.mjs'

test('Device metrics require a serial and a valid Android package',()=>{
  assert.throws(()=>argumentsFor([]))
  assert.throws(()=>argumentsFor(['--serial','a1']))
  assert.throws(()=>argumentsFor(['--serial','a1','--package','com.test;ls']))
  assert.equal(argumentsFor(['--serial','A1','--package','com.android.chrome']).period,5)
})
test('Read Android UI frame deltas and skip stale data across restarts',()=>{
  const a={t:0,graphics:gfx('Stats since: 12345ns\nTotal frames rendered: 10\nJanky frames: 2 (20.0%)')}
  const b={t:5000,graphics:gfx('Stats since: 12345ns\nTotal frames rendered: 310\nJanky frames: 5 (1.61%)')}
  assert.deepEqual(interval(a,b),{seconds:5,frames:300,jankyPct:1,uiFps:60})
  assert.equal(interval(b,a),null)
  assert.equal(interval(a,{...b,graphics:{...b.graphics,since:'999'}}),null)
  assert.equal(interval(a,{...b,graphics:gfx('')}),null)
})
test('Memory, power and thermal units are explicit, optional fields stay null',()=>{
  const stats=summary([{t:10,graphics:gfx(''),pssMiB:memory('TOTAL PSS: 102400    TOTAL RSS: 204800'),
    thermal:thermal('Thermal Status: 2\nTemperature{mValue=65.4, mType=0, mName=cpu, mStatus=2}'),
    battery:battery(' USB powered: true\n  temperature: 393\n level: 91\n scale: 100')}])
  assert.equal(stats.peakBatteryC,39.3)
  assert.equal(stats.chargingDuringTest,true)
  assert.equal(stats.peakPssMiB,100)
  assert.equal(stats.peakThermalStatus,2)
  assert.equal(stats.peakCpuC,65.4)
  assert.equal(stats.peakGpuC,null)
  assert.equal(stats.uiFps,null)
  assert.equal(memory('  TOTAL  65536    106  10  10  '),64)
  assert.equal(memory(''),null)
  assert.equal(battery('').temperatureC,null)
})
