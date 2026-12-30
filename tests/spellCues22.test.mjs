import test from 'node:test'
import assert from 'node:assert/strict'
import {art} from '../public/spellArt.js'
import {spells} from '../public/abilityData.js'
import {corridor22,drawTarget22,drawSignature22} from '../public/spellCues22.js'
import {drawEffects,drawAura} from '../public/effects.js'

test('Directional previews follow the combat hitbox through a quarter turn',()=>{
  const from={x:50,y:110}
  const line=corridor22(from,{x:80,y:110},'wave')
  assert.deepEqual(line.corners,[{x:15,y:-47},{x:930,y:-47},{x:930,y:267},{x:15,y:267}])
  for(const spell of ['fork','swarm','breath']){
    const cone=corridor22(from,{x:50,y:130},spell)
    assert.equal(cone.width(0),85)
    assert.equal(cone.width(880),481)
    assert.ok(Math.abs(cone.corners[1].x-531)<.001)
    assert.equal(cone.corners[1].y,990)
  }
  assert.equal(corridor22(from,from,'hammer'),null)
  for(const [id,skill] of Object.entries(art)){
    if(!['swarm','breath','fork'].includes(skill.type))continue
    for(let r=1;r<=4;r++){
      const shape=corridor22(from,{x:70,y:110,skillId:id,corridorRank:r},skill.type)
      const atRank=values=>values?.length?(r>values.length?values.at(-1):values[r-1]):null
      const length=atRank(spells[id]?.Ucs3)||880
      assert.equal(shape.length,length)
      assert.ok(Math.abs(shape.width(length)-(atRank(spells[id]?.Ucs4)||85+length*.45))<.001)
    }
  }
})
function canvas(){
  return new Proxy({canvas:{width:810,height:500},depth:0,lines:0,save(){this.depth++},restore(){this.depth--}},
    {get(o,k){
      if(k in o)return o[k]
      return (...a)=>{
        for(const v of a)if(typeof v==='number')assert.ok(Number.isFinite(v),String(k))
        if(k==='lineTo')o.lines++
        if(k==='createRadialGradient'||k==='createLinearGradient')return {addColorStop(){}}
      }
    }})
}
const project=(x,y)=>({x:x*.34+250,y:y*.32+180})
test('All map abilities have finite aiming and effect paths on both quality tiers',()=>{
  const c=canvas(),hero={x:0,y:0,hp:800}
  const paths=new Set()
  for(const [skillId,d] of Object.entries(art)){
    const e={skillId,kind:'skill',id:3,fromX:0,fromY:0,x:300,y:15,range:520,radius:210,target:8,t:0,classic:true}
    for(const low of [true,false]){
      drawTarget22(c,e,hero,project,.3,low)
      drawTarget22(c,{...e,invalid:true},hero,project,.6,low)
      const before=c.lines
      drawSignature22(c,e,.25,project,low)
      if(c.lines>before)paths.add(d.type)
      drawEffects(c,[e],null,project,()=>0,.25,.33,low)
      assert.equal(c.depth,0)
    }
  }
  for(const type of ['wave','impale','fireline','fork','breath','stomp','sleep','jump','divine','blizzard','quake','silence','frost'])assert.ok(paths.has(type),type)
  drawAura(c,{own:false,x:250,y:200,radius:32,tall:80,u:{kind:'hero',team:1,hp:600}},true,.21)
  assert.equal(c.depth,0)
})
test('A hammer impact waits for arrival and expires without mutating its event',()=>{
  const e=Object.freeze({id:1,kind:'skill',skillId:'AHtb',x:240,y:50,fromX:0,fromY:0,flight:.8,classic:true})
  const c=canvas()
  drawSignature22(c,e,.4,project)
  assert.equal(c.lines,0)
  drawSignature22(c,e,.85,project)
  assert.ok(c.lines>0)
  const hits=c.lines
  drawSignature22(c,e,1.5,project)
  assert.equal(c.lines,hits)
  assert.equal(c.depth,0)
})
