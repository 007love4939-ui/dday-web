import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fountains,fountainsFor,atFountain,recoverAtFountain,fountainFootprint} from '../public/fountains28.js'
import {fountainArt} from '../public/fountainArt28.js'
import {createGame,step,command,MODES} from '../public/sim.js'
import {walkable,BASES} from '../public/world.js'
import {findPath} from '../public/nav.js'
import war from '../public/vendor/war3-fx.js'
const match=(rules='classic',bot=false)=>{
 const s=createGame({size:1,rules,seed:777,slots:['Hmkg','Uear'].map((hero,team)=>({id:team*5,team,hero,bot,level:3}))})
 s.nextWave=1000
 return s
}
const player=(s,team)=>s.units.find(u=>u.kind==='hero'&&u.team===team)
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b)
test('JASS coordinates, model identifiers, invulnerability, mode and team selection',()=>{
 assert.deepEqual(fountains.map(f=>[f.team,f.code,f.x,f.y,f.angle,f.invulnerable]),[
  [0,'nbfl',-5760,-1728,-Math.PI/2,true],[1,'ndfl',6528,-2112,-Math.PI/2,true]])
 for(const rules of MODES){
  const s=match(rules),expected=rules==='training'?0:rules==='survival'?1:2
  assert.equal(fountainsFor(s).length,expected)
  for(const f of fountains){
   assert.ok(!s.units.some(u=>u.code===f.code))
   const h=player(s,f.team)
   if(h)assert.equal(atFountain(s,h),f.team<expected)
  }
 }
})
test('Allied healing includes exactly 700, excludes enemies, dead units, neutrals and buildings',()=>{
 const s=match()
 for(const f of fountains){
  const sign=f.team?-1:1
  const u={kind:'hero',team:f.team,hp:5,maxHp:755,mp:0,maxMp:115,x:f.x+sign*420,y:f.y+560}
  for(const invalid of [{hp:0},{team:1-f.team},{team:2},{kind:'tower'},{kind:'base'},{y:u.y+.001}]){
   const v={...u,...invalid},before={...v}
   assert.equal(recoverAtFountain(s,v),false)
   assert.deepEqual(v,before)
  }
  assert.equal(recoverAtFountain(s,u),true)
  close(u.hp,20.1);close(u.mp,2.3)
  u.hp=754;u.mp=114
  recoverAtFountain(s,u)
  assert.deepEqual([u.hp,u.mp],[755,115])
 }
})
test('A full simulation tick adds natural regeneration and a 2 percent bonus only inside the circle',()=>{
 for(const f of fountains){
  const s=match(),h=player(s,f.team)
  const edge=f.x+(f.team?-700:700)
  Object.assign(h,{mode:'stop',hp:1,mp:0,x:edge,y:f.y})
  step(s,.95)
  assert.deepEqual([h.hp,h.mp],[1,0])
  step(s,.05)
  close(h.hp,1+h.hpRegen+h.maxHp*.02);close(h.mp,h.mpRegen+h.maxMp*.02)
  for(const [x,y] of [[edge+(f.team?-1:1),f.y],BASES[f.team],[0,-1952]]){
   Object.assign(h,{hp:20,mp:10,x,y})
   step(s,1)
   close(h.hp,20+h.hpRegen);close(h.mp,10+h.mpRegen)
  }
 }
})
test('Allied troops gain health once per second with no mana property or building repair',()=>{
 const s=match(),h=player(s,0)
 const creep={id:++s.uid,team:0,kind:'creep',code:'hfoo',hp:60,maxHp:300,x:h.x,y:h.y,mode:'stop',dummy:true}
 s.units.push(creep)
 step(s,2)
 assert.equal(creep.hp,72);assert.equal(creep.mp,undefined)
 const clone=JSON.parse(JSON.stringify(s))
 step(s,3);step(clone,3)
 assert.deepEqual(JSON.parse(JSON.stringify(s)),clone)
})
test('Solid center and clickable rim for both landmarks, compatible with old saves',()=>{
 for(const f of fountains){
  const s=match(),h=player(s,f.team)
  assert.ok(!walkable(f.x,f.y))
  assert.ok(fountainFootprint(f.x-128,f.y-128))
  assert.ok(!fountainFootprint(f.x+128,f.y+128))
  assert.equal(command(s,h.slot,{type:'move',x:f.x,y:f.y}),undefined)
  const end={...h.goal}
  assert.ok(walkable(end.x,end.y))
  assert.ok(findPath(h.x,h.y,end.x,end.y).length)
  for(let i=0;i<100&&h.mode==='move';i++){
   step(s,.05)
   assert.ok(!fountainFootprint(h.x,h.y))
  }
  close(h.x,end.x);close(h.y,end.y)
  assert.ok(atFountain(s,h))
  delete s.fountainMap28
  Object.assign(h,{mode:'stop',x:f.x,y:f.y,route:[{x:f.x,y:f.y}]})
  step(s,.05)
  assert.ok(walkable(h.x,h.y)&&atFountain(s,h))
  assert.equal(h.route,undefined)
 }
})
test('A wounded bot leaves its keep, reaches its own fountain, and waits to recover',()=>{
 const s=match('classic',true)
 for(const f of fountains){
  const h=player(s,f.team)
  Object.assign(h,{x:BASES[f.team][0],y:BASES[f.team][1],items:[],gold:0,wood:0,hp:55,thinkAt:0,aiShopAt:200})
  assert.ok(!atFountain(s,h))
 }
 step(s,7)
 for(const f of fountains){
  const h=player(s,f.team)
  assert.ok(atFountain(s,h),JSON.stringify([f.team,h.x,h.y,h.tactic]))
  assert.ok(h.resting)
  assert.equal(h.mode,'stop')
  const before=h.hp
  step(s,1)
  close(h.hp,before+h.hpRegen+.02*h.maxHp)
 }
})
test('Both MDX models, both effects, all their textures and the WAVE loop are present',()=>{
 const read=p=>readFileSync(new URL('../public/assets/'+p,import.meta.url))
 for(const name of ['nbfl','ndfl','anrl28','anrm28']){
  const {tex,seq}=fountainArt[name]
  const model=war.parseMDX(Uint8Array.from(read('spells/'+name+'.mdx')).buffer)
  assert.equal(seq[0][0],'Stand')
  assert.ok(model.ParticleEmitters2.length)
  for(const t of model.Textures)if(t.Image){
   assert.equal(read('spells/'+tex[t.Image]+'.png').toString('ascii',1,4),'PNG')
  }
 }
 assert.equal(read('sfx/fountain28.wav').toString('ascii',8,12),'WAVE')
})
