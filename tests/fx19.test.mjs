import assert from 'node:assert/strict'
import test from 'node:test'
import {cueFor, elementOf, streakOf, synthesize} from '../public/fx19.js'
import {soundEvent, setMuted} from '../public/sfx.js'
import {drawEffects, drawAura, drawBars} from '../public/effects.js'

test('Effects share the simulation type with audio, including fallback and streaks',()=>{
  for (const element of ['fire','ice','lightning','holy','shadow','nature']) {
    const e={kind:'skill',element}
    assert.equal(cueFor(e),element)
    assert.equal(elementOf(e),element)
  }
  assert.equal(cueFor({kind:'shot',weapon:'bow'}),'bow')
  assert.equal(cueFor({kind:'hit',weapon:'hammer'}),'hammer')
  assert.equal(cueFor({kind:'hit',weapon:'blade'}),'blade')
  assert.equal(cueFor({kind:'shot',weapon:'magic'}),'magic')
  assert.equal(cueFor({kind:'skill',skill:'heal',element:'holy'}),'heal')
  assert.equal(cueFor({kind:'heal'}),'heal')
  assert.equal(elementOf({kind:'skill',skillId:'AOcl'}),'lightning')
  assert.equal(cueFor({kind:'announce',text:'First Blood'}),'streak1')
  assert.equal(cueFor({kind:'announce',text:'Double Kill'}),'streak2')
  assert.equal(cueFor({kind:'announce',text:'Triple Kill'}),'streak3')
  assert.equal(streakOf({streak:8}),3)
  assert.doesNotThrow(()=>{setMuted(true);soundEvent({kind:'hit'});setMuted(false);soundEvent({kind:'skill',element:'ice'})})
})

test('Generated SFX have distinct PCM, bounded peaks and a smooth release',()=>{
  const hashes = new Set()
  for(const id of ['bow','blade','hammer','magic','impact','fire','ice','lightning','holy','nature','shadow','streak1','streak2','streak3','focus']){
    const samples=synthesize(id)
    assert.ok(samples instanceof Float32Array)
    assert.ok(samples.length > 2205 && samples.length <= 24256)
    let peak=0, energy=0
    for(const v of samples) {
      peak=Math.max(peak,Math.abs(v))
      energy+=v*v
    }
    assert.ok(peak>.84 && peak<.86,id)
    assert.ok(energy>1 && Math.abs(samples.at(-1))<.003,id)
    assert.equal(hashes.has(energy),false)
    hashes.add(energy)
  }
  assert.equal(synthesize('missing'),null)
})

test('VFX on mobile and desktop draw valid paths, bosses, wards, projectiles and offscreen notices',()=>{
  let depth=0
  const calls=[]
  const c=new Proxy({canvas:{width:1440,height:720,clientWidth:720,clientHeight:360},save(){depth++},restore(){depth--},
    measureText(s){return {width:s.length*10}},fillText(s){calls.push(s)}},{
      get(o,k){return k in o?o[k]:(...args)=>{
        for (const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),k)
        if(k==='createRadialGradient'||k==='createLinearGradient')return {addColorStop(){}}
      }}
  })
  const all=['fire','ice','lightning','holy','nature','shadow','physical']
  const spells=all.map((element,i)=>({element,x:200+i*45,y:215,t:0,kind:'skill',id:3+i,text:element,fromX:120,fromY:180,team:i%2,index:i%4}))
  const events=[...spells,{kind:'announce',text:'Double Kill',id:1,t:0},{kind:'heal',x:90,y:110,id:2,t:0,text:'+90'},
    ...['blade','hammer','magic','bow'].map((weapon,i)=>({kind:i<2?'hit':'shot',id:20+i,t:0,weapon,fromX:90,fromY:180,x:160+i*30,y:110,text:'-200'}))]
  for(const low of [false,true]){
    for(const t of [.014,.09,.25,.45,.62,.704,.963,1.16,1.59]) {
      drawEffects(c,events,{x:120,y:100,t:0},(x,y,z=0)=>({x,y:y-z*.36}),()=>0,t,.36,low)
      assert.equal(depth,0)
    }
    for(const u of [{team:2,kind:'creep',boss:true,name:'Judge'},{team:0,kind:'tower',spawner:true,invulnerable:true},
        {kind:'hero',team:1,name:'Bot DK',level:100,mp:50,maxMp:75,shield:99}]){
      const a={x:250,y:140,radius:35,tall:70,u:{...u,hp:300,maxHp:700}}
      drawBars(c,a,null,low,0)
      drawAura(c,a,false,.05)
      assert.equal(depth,0)
    }
  }
  assert.ok(calls.includes('Judge'))
  assert.ok(calls.includes('Double Kill'))
  assert.ok(calls.includes('Đang bảo vệ'))
})
