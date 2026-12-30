import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import war from '../public/vendor/war3-fx.js'
import {spellPlan,levelDuration} from '../public/classicSpells.js'
import {specs} from '../public/spellArt.js'
import {clips,cues} from '../public/classicAudio.js'
import {drawLevelUp} from '../public/effects.js'
import {createGame,command} from '../public/sim.js'

test('Classic level-up stays on the hero for one full MDX sequence and has its original sound',()=>{
 const e={kind:'levelup',source:87,x:0,y:-210,team:1}
 const jobs=spellPlan(e)
 assert.equal(jobs.length,1)
 const [j]=jobs
 assert.equal(j.owner,e.source)
 assert.equal(j.name,'levelupcaster')
 assert.equal(j.x,e.x)
 assert.equal(j.y,e.y)
 assert.equal(j.delay,0)
 assert.ok(!j.end)
 const mdx=readFileSync(new URL('../public/assets/spells/'+j.name+'.mdx',import.meta.url))
 const model=war.parseMDX(mdx.buffer.slice(mdx.byteOffset,mdx.byteOffset+mdx.byteLength))
 const [start,end]=model.Sequences[0].Interval
 assert.equal((end-start)/1000,levelDuration)
 assert.equal(j.life,levelDuration)
 assert.equal(model.ParticleEmitters2.length,3)
 for(const tex of Object.values(specs[j.name].tex)){
   const png=readFileSync(new URL('../public/assets/spells/'+tex+'.png',import.meta.url))
   assert.equal(png.toString('ascii',1,4),'PNG')
 }
 assert.equal(cues.upgrade,j.name)
 const wav=readFileSync(new URL('../public/assets/sfx/classic/'+clips[j.name][0]+'.wav',import.meta.url))
 assert.equal(wav.toString('ascii',8,12),'WAVE')
})
test('Level-up has a usable fallback when the MDX renderer is unavailable',()=>{
 let balance=0,rays=0,rings=0
 const gradient=()=>({addColorStop(){}})
 const c={save(){balance++},restore(){balance--},createLinearGradient:gradient,createRadialGradient:gradient,
   translate(){},fillRect(){},beginPath(){},ellipse(){rings++},stroke(){},moveTo(){},lineTo(){rays++}}
 drawLevelUp(c,{x:400,y:300,radius:31,tall:55},.45)
 assert.equal(balance,0)
 assert.ok(rings&&rays)
})
test('Training still awards all five levels, capped at maximum, without a fake skill cast',()=>{
 const s=createGame({rules:'training',size:1,seed:187,slots:[{team:0,id:0},{team:1,id:5,bot:true}]})
 const h=s.units.find(u=>u.kind==='hero'&&u.slot===0)
 assert.equal(h.level,1)
 const practice=()=>command(s,0,{type:'training',option:'level'})
 practice()
 assert.equal(h.level,6)
 assert.ok(!s.events.some(e=>e.kind==='skill'))
 for(let k=0;k<40;k++)practice()
 const end=h.level
 practice()
 assert.equal(h.level,end)
})
