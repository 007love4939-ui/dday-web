import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {HEROES} from '../public/data.js'
import {skills,heroes,clips,cues,items} from '../public/classicAudio.js'
import {spellSound,setMuted} from '../public/sfx.js'
import {createGame,command} from '../public/sim.js'
const report=JSON.parse(fs.readFileSync(new URL('../tools/classic-audio.json',import.meta.url)))
test('Audio covers the roster, every spell and the original Nuke item',()=>{
  assert.equal(Object.keys(heroes).length,78)
  assert.equal(Object.keys(skills).length,263)
  for(const d of HEROES){
    for(const kind of ['select','move','attack'])assert.ok(clips[heroes[d.id][kind]]?.length,d.id+' '+kind)
    for(const {id} of d.skills){
      const [a,b,wait]=skills[id]
      assert.ok(clips[a]?.length,id)
      if(b){
        assert.ok(clips[b]?.length,id)
        assert.ok(wait==='f'||Number(wait)>=0,id)
      }
    }
  }
  for(const id of Object.values(cues))assert.ok(clips[id]?.length)
  assert.equal(heroes.Hmkg.select,'muradinwhat')
  assert.equal(heroes.Hamg.select,'jainawhat')
  assert.equal(skills.A06G[0],'possessionmissilehit')
  assert.equal(skills.A082[0],'spirittouch')
  assert.equal(skills.AHtc[0],'thunderclapcaster')
  assert.equal(skills.A003[0],'monsoonrainloop')
  assert.deepEqual(skills.AHtb,['stormboltlaunch','thunderboltmissiledeath','f'])
  assert.equal(report.files[clips[items.I012][0]].source,'JDay199b.w3x/war3mapImported/Nuke2.wav')
  setMuted(true)
  assert.equal(spellSound({skillId:'AHtc'}),true)
  assert.equal(spellSound({skillId:'missing'}),false)
  setMuted(false)
})
test('Shipped recordings match original PCM files and source manifest',()=>{
  const keys=new Set(Object.values(clips).flat())
  assert.equal(keys.size,Object.keys(report.files).length)
  for(const key of keys){
    const file=report.files[key]
    const buf=fs.readFileSync(new URL('../public/assets/sfx/classic/'+key+'.wav',import.meta.url))
    assert.equal(buf.toString('ascii',0,4),'RIFF',key)
    assert.equal(buf.toString('ascii',8,12),'WAVE',key)
    assert.equal(createHash('sha256').update(buf).digest('hex'),file.sha256,key)
    assert.ok(file.duration>0&&file.duration<10,key)
  }
})
test('Activating Nuke carries the map item ID to the mixer',()=>{
  const game=createGame({rules:'training',size:1,seed:19,slots:[{team:0,id:0,hero:'Hmkg'},{team:1,id:5,hero:'Uear'}]})
  const h=game.units.find(u=>u.kind==='hero'&&u.slot===0)
  const foe=game.units.find(u=>u.kind==='hero'&&u.slot===5)
  Object.assign(foe,{x:h.x+120,y:h.y})
  h.items.push('I012')
  assert.equal(command(game,0,{type:'use',index:h.items.indexOf('I012')}),undefined)
  assert.ok(game.events.some(e=>e.kind==='skill'&&e.itemId==='I012'))
})
