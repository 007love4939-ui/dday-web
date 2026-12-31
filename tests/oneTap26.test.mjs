import test from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { command, createGame, MODES, step } from '../public/sim.js'
import { classicSkill } from '../public/classicSkill19.js'
import { learning } from '../public/learningRules.js'
import { skillCosts } from '../public/learning.js'
import { selfCast } from '../public/ui.js'
import { skillPoint, tapSkillTarget } from '../public/mobile19.js'

const slots={AHtc:'Hmkg0',AOws:'Otch2',AEfk:'E00J0',A08Q:'O0041',A06K:'H00C3',A08N:'O00B3',A02O:'H00U1',T00G:'Uktl2',A02D:'H00P2'}
const heals=new Set(['A02O','T00G','A02D'])
function fight(id,rules='classic'){
 const hero=HEROES.find(h=>h.skills.some(d=>d.id===id))
 const slot=5*hero.team,index=hero.skills.findIndex(d=>d.id===id)
 const s=createGame({rules,seed:51,size:1,slots:[{id:slot,team:hero.team,hero:hero.id},
   {id:5-slot,team:1-hero.team,hero:hero.team?'Hmkg':'Otch'}]})
 const h=s.units.find(u=>u.slot===slot&&u.kind==='hero')
 const foe=s.units.find(u=>u.kind==='hero'&&u.team!==hero.team)
 for(const v of [h,foe])Object.assign(v,{level:20,x:0,y:-1952,mp:900,maxMp:2000,hp:2500,maxHp:7000,armor:0,bot:false,mode:'stop',auto:false,spawnUntil:0,skillLevels:[0,0,0,0]})
 foe.x=110
 const ally={...foe,id:999,slot:slot+1,x:-140,team:h.team,hp:300}
 s.units=[h,foe,ally];s.freeCast=false
 h.skillLevels[index]=1
 return {s,h,foe,ally,index,base:hero.skills[index]}
}
test('Every rank of the nine hero slots casts on self with no target or aim range',()=>{
 for(const [id,slot] of Object.entries(slots))for(const rules of MODES){
   const {h,foe,index,base}=fight(id)
   const s={rules,units:[h,foe],time:0}
   assert.equal(h.code+index,slot)
   for(let rank=1;rank<=learning(h,index).max;rank++){
     const d=classicSkill(s,base,rank)
     assert.equal(selfCast(d),true,id+'/'+rules)
     assert.equal(d.range,0)
     assert.equal(skillCosts(s,d).at(-1)[1],'Bản thân')
     assert.deepEqual(tapSkillTarget(s,h,d,foe.id,'hp'),{})
     const p=skillPoint(s,h,d,1,0,1,foe.id)
     assert.deepEqual([p.x,p.y,p.range,p.target],[h.x,h.y,0,undefined])
   }
 }
})
test('One button casts once at the hero with normal costs, effects and cooldown',()=>{
 for(const rules of ['classic','fast','training'])for(const id of Object.keys(slots)){
   const {s,h,foe,ally,index,base}=fight(id,rules)
   const d=classicSkill(s,base,1),loc=[h.x,h.y,h.facing],action={type:'cast',index}
   assert.equal(command(s,h.slot,action),undefined,rules+'/'+id)
   assert.deepEqual([h.x,h.y,h.facing],loc)
   const events=()=>s.events.filter(e=>e.kind==='skill'&&e.skillId===id)
   assert.deepEqual(events().map(e=>[e.target,e.x,e.y]),[[h.id,h.x,h.y]])
   assert.equal(h.cd[index],d.cd)
   assert.equal(h.mp,900-d.cost+(id==='A02D'?100:0))
   assert.match(command(s,h.slot,action),/đang hồi/)
   assert.equal(events().length,1)
   if(id==='A02O'||id==='A08N'){
     assert.equal(h.pendingSpells[0].unit,h.id)
     for(let i=0;i<22;i++)step(s,.05)
   }
   if(heals.has(id)){
     assert.ok(h.hp>2500,id)
     assert.ok(ally.hp<350,'ally must not receive '+id)
   }else assert.ok(foe.hp<2500,rules+'/'+id)
 }
})
test('No target needed, old targeted orders stay centered and cast restrictions still apply',()=>{
 for(const id of Object.keys(slots)){
   const {s,h,index}=fight(id)
   s.units=[h]
   const cast=()=>command(s,h.slot,{type:'cast',index,target:999,x:1310,y:-1910})
   h.skillLevels[index]=0;assert.match(cast(),/Chưa học/)
   h.skillLevels[index]=1;h.stun=2;assert.match(cast(),/choáng/)
   h.stun=0;h.silenceUntil=1;assert.match(cast(),/câm lặng/)
   h.silenceUntil=0;h.mp=0;assert.match(cast(),/Thiếu năng lượng/)
   h.mp=900;assert.equal(cast(),undefined)
   assert.equal(s.events.find(e=>e.skillId===id).target,h.id)
 }
})
test('Directional spells and targeted healing retain independent aim',()=>{
 for(const rules of ['classic','fast'])for(const id of ['AOsh','AUim','ANbf','T00C']){
   const {s,h,foe,ally,base,index}=fight(id,rules)
   const d=classicSkill(s,base,1)
   assert.equal(selfCast(d),false)
   const p=skillPoint(s,h,d,id==='T00C'?-1:1,0,.2)
   if(id==='T00C'){
     assert.equal(p.target,ally.id)
     assert.equal(command(s,h.slot,{type:'cast',index,target:ally.id}),undefined)
     assert.equal(h.pendingSpells[0].unit,ally.id)
   }else{
     const side={...foe,id:998,x:0,y:h.y+300}
     s.units.push(side)
     assert.ok(p.x>h.x)
     assert.equal(command(s,h.slot,{type:'cast',index,x:p.x,y:p.y}),undefined)
     assert.ok(foe.hp<2500)
     assert.equal(side.hp,2500)
   }
 }
})
