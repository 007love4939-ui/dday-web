import test from 'node:test'
import assert from 'node:assert/strict'
import { HEROES } from '../public/data.js'
import { prepareHeroes } from '../public/abilities.js'
import { classicSkill } from '../public/classicSkill19.js'
import { playerEffects } from '../public/playerHud.js'
import { quickInfo } from '../public/skillHud.js'
import { detailTable } from '../public/learning.js'
import { learning } from '../public/learningRules.js'
import { skillPoint, attackTarget } from '../public/mobile19.js'
import { heroCard } from '../public/ui.js'

prepareHeroes(HEROES)
const state={rules:'classic',settings:{cooldown:1}}
const hero=code=>({code,id:1,team:0,level:25,points:5,attributeRank:0,skillLevels:[0,0,0,0],
  str:62,agi:60,int:55,hp:600,maxHp:1600,mp:450,maxMp:550,damage:92,x:-3908,y:-1920})
const def=h=>HEROES.find(d=>d.id===h.code)
const quick=(h,i,s=state)=>quickInfo(h,s,def(h).skills[i],i)
const table=(h,i,s=state)=>detailTable(def(h).skills[i],h,learning(h,i),s)
const text=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')

test('Classic spell cards preview the first rank and compare a learned rank to its upgrade',()=>{
  const h=hero('Otcc')
  assert.match(text(quick(h,0)),/Hồi 16 s/)
  h.skillLevels[0]=2
  assert.match(text(quick(h,0)),/Hồi 26 s → 36 s/)
  assert.match(text(table(h,0)),/Hồi chiêu 16 s 26 s 36 s 46 s/)
  h.skillLevels[3]=2
  assert.match(text(quick(h,3)),/Mana 170 → 190 Hồi 170 s → 190 s Tầm Bản thân/)
  assert.match(text(table(h,3)),/Mana 150 170 190 Hồi chiêu 150 s 170 s 190 s/)
  h.skillLevels[3]=3
  assert.match(text(quick(h,3)),/Mana 190 Hồi 190 s/)
  assert.doesNotMatch(quick(h,3),/→/)
})

test('Classic skill previews use the same spell as the match and leave other modes unchanged',()=>{
  const h=hero('Hmkg'),d=def(h),fast={...state,rules:'fast'}
  const raw=structuredClone(d.skills[1])
  assert.match(text(quick(h,1)),/Mana 90 Hồi 11 s Tầm 600/)
  assert.match(heroCard(d,state),/Storm Bolt · 90 MP · 11s/)
  assert.match(text(quick(h,1,fast)),/Mana 52 Hồi 8 s Tầm 800/)
  assert.match(text(quick(h,1,{...fast,freeCast:true})),/Mana 0 Hồi 0 s/)
  assert.match(text(quick(h,1,{rules:'custom',settings:{cooldown:.75}})),/Mana 52 Hồi 6 s/)
  assert.doesNotMatch(quick(h,2),/quickCosts/)
  assert.deepEqual(d.skills[1],raw)
})

test('Classic Ensnare distinguishes immobilization from stun and respects the 500-unit cast range',()=>{
  const h=hero('O001')
  h.skillLevels[0]=4
  assert.match(text(quick(h,0)),/Mana 65 Hồi 11 s Tầm 500/)
  assert.match(text(quick(h,0)),/Trói[^]*6 s/)
  assert.doesNotMatch(text(quick(h,0)),/choáng|ST ban đầu/i)
  const skill=classicSkill(state,def(h).skills[0],4)
  const target={id:2,team:1,hp:100,x:h.x+501,y:h.y,kind:'hero'}
  const cast=()=>skillPoint({...state,units:[target]},h,skill,1,0,1,2)
  assert.equal(cast().invalid,'Không có mục tiêu trong tầm')
  target.x--
  assert.equal(cast().target,2)
  assert.equal(cast().range,500)
  assert.deepEqual(playerEffects({...h,root:2.1},80),[{label:'Trói chân',seconds:3,bad:true}])
  assert.deepEqual(playerEffects({...h,root:0},80),[])
})

test('Classic mobile aim honors structure targeting and spells centered on the caster',()=>{
  const h=hero('Hmkg')
  const [clap,bolt]=def(h).skills.map(d=>classicSkill(state,d,1))
  const tower={kind:'tower',id:3,hp:1000,x:h.x+490,y:h.y,team:1}
  const cast=d=>skillPoint({...state,units:[tower]},h,d,1,0,1,3)
  assert.equal(cast(bolt).target,3)
  // AHtc inherits ranks 1–3 from JDay's AbilityData. Only rank 4 overrides aare.
  assert.deepEqual(cast(clap),{x:h.x,y:h.y,range:0,radius:250})
  assert.deepEqual([1,2,3,4].map(r=>cast(classicSkill(state,def(h).skills[0],r)).radius),[250,300,350,400])
  assert.equal(cast(def(h).skills[1]).target,undefined)
})

test('Classic mobile targeting drops invisible enemies, then reacquires them when visible',()=>{
  const h=hero('Hmkg'),bolt=classicSkill(state,def(h).skills[1],1)
  const target={kind:'hero',id:2,team:1,hp:100,x:h.x+320,y:h.y,cloakUntil:12}
  const s={...state,time:11,units:[target]}
  assert.equal(attackTarget(s,h,null,2),undefined)
  assert.equal(skillPoint(s,h,bolt,1,0,1,2).target,undefined)
  s.time=12
  assert.equal(attackTarget(s,h,null,2),target)
  assert.equal(skillPoint(s,h,bolt,1,0,1,2).target,2)
})

test('Classic toggle feedback is independent from timed debuffs',()=>{
  const h={...hero('O001'),immolate:{next:90},root:2.1,disarmedUntil:91}
  assert.match(heroCard(def(h),state),/Bật\/tắt · 5 MP\/s/)
  assert.deepEqual(playerEffects(h,89),[
    {label:'Trói chân',seconds:3,bad:true},
    {label:'Tước vũ khí',seconds:2,bad:true},
    {label:'Vòng lửa',seconds:null,bad:false}
  ])
})

test('Every Classic hero can inspect all skill ranks without changing the roster',()=>{
  const before=structuredClone(HEROES)
  for(const d of HEROES){
    const h=hero(d.id)
    for(const [i,sk] of d.skills.entries()){
      const tableHtml=table(h,i)
      assert.doesNotMatch(tableHtml,/NaN|undefined|Infinity/,sk.id)
      for(let rank=0;rank<=learning(h,i).max;rank++){
        h.skillLevels[i]=rank
        const html=quick(h,i)
        assert.doesNotMatch(html,/NaN|undefined|Infinity/,sk.id+' '+rank)
        assert.match(html,/class="quickRows"><div>/,sk.id+' '+rank)
      }
    }
  }
  assert.deepEqual(HEROES,before)
})
