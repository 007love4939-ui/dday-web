import {test} from 'node:test'
import assert from 'node:assert/strict'
import {army,setup} from './summonArmy46.mjs'
import {command,step,migrateGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {packs42} from '../public/summonData42.js'
import {classicSkill} from '../public/classicSkill19.js'
import {summonRoom46,summonNotice46,summonFull46} from '../public/abilities.js'
import {recorder,player} from '../public/replay24.js'
import {teamView} from '../public/vision22.js'

const copy=x=>JSON.parse(JSON.stringify(x))
test('46 both camps, all Classic pack ranks, at 0, 13 and 14 hired units',()=>{
  const blocked=[0,0]
  let checked=0,partial=0,hybrid=0
  for(const def of HEROES)for(const [index,a] of def.skills.entries()){
    const pack=packs42[a.id]
    if(!pack)continue
    for(const owned of [0,13,14]){
      const base=army(def,owned)
      for(const [i,[code,count,life,cost,cd]] of pack.entries()){
        const {s,slot}=copy({s:base.s,slot:base.slot}),h=s.units.find(u=>u.slot===slot)
        const rank=i+1,d=classicSkill(s,a,rank)
        h.skillLevels[index]=rank
        const notice=summonNotice46(teamView(s,h.team),h,d,rank)
        const before=h.mp,err=command(s,slot,{type:'cast',index})
        const label=[def.id,a.id,rank,owned].join('/')
        const spawned=s.units.filter(u=>u.owner===h.id&&u.summonedBy===a.id)
        assert.equal(spawned.length,Math.min(count,14-owned),label)
        if(owned===14&&a.type!=='infernal'){
          assert.equal(err,summonFull46,label)
          assert.equal(notice?.blocked,true,label)
          assert.deepEqual([h.mp,h.cd[index]],[before,0],label)
          blocked[h.team]++
        }else{
          assert.equal(err,undefined,label)
          assert.deepEqual([before-h.mp,h.cd[index]],[cost,cd],label)
          if(owned===14){hybrid++;assert.equal(notice.blocked,false)}
          else if(owned===13&&count>1){
            partial++
            assert.equal(notice?.badge,'1/'+count,label)
          }else assert.equal(notice,null,label)
        }
        checked++
      }
    }
  }
  assert.deepEqual({checked,blocked,partial,hybrid},{checked:267,blocked:[40,40],partial:60,hybrid:9})
})

test('46 rejected summons keep windup and resources, live cargo counts, dead and foreign troops do not',()=>{
  const {s,h,slot,soldiers,action}=setup('AHwe')
  const cargo=soldiers[0]
  s.units=s.units.filter(u=>u!==cargo)
  soldiers[1].cargo39=[cargo]
  h.windup={target:123,at:s.time+.25}
  const before=copy(s)
  for(let i=0;i<7;i++)assert.equal(command(s,slot,action),summonFull46)
  assert.deepEqual(copy(s),before)
  cargo.owner=999999
  assert.equal(summonRoom46(s,h),1)
  cargo.owner=h.id;cargo.hp=0
  delete h.windup
  assert.equal(command(s,slot,action),undefined)
  assert.equal(h.mp,2875)
  assert.equal(h.cd[action.index],20)
  assert.equal(summonRoom46(s,h),0)
})

test('46 mirror cleanses, split shields and infernal strikes at full capacity',()=>{
  for(const id of ['AOmi','A02R','AUin']){
    const {s,h,slot,action}=setup(id)
    const target=s.units.find(u=>u.kind==='hero'&&u.team!==h.team)
    Object.assign(target,{x:h.x+80,y:h.y,spawnUntil:0,mode:'stop'})
    const hp=target.hp
    h.slow=3
    assert.equal(command(s,slot,action),undefined,id)
    assert.ok(h.mp<3000&&h.cd[action.index]>0,id)
    assert.equal(s.units.filter(u=>u.owner===h.id).length,14)
    if(id==='AOmi')assert.equal(h.slow,0)
    if(id==='A02R')assert.ok(h.shield>0)
    if(id==='AUin')assert.ok(target.hp<hp&&target.stun>0)
  }
})

test('46 raise uses only the corpses for which there is room',()=>{
  const {s,h,slot,soldiers,action}=setup('AUan')
  const bodies=[1,2,3].map(id=>({kind:'creep',id:10000+id,x:h.x,y:h.y,hp:0}))
  s.units.push(...bodies)
  assert.equal(command(s,slot,action),summonFull46)
  assert.ok(bodies.every(u=>!u.consumed))
  soldiers[0].owner=999999
  assert.equal(command(s,slot,action),undefined)
  assert.equal(bodies.filter(u=>u.consumed).length,1)
  assert.equal(summonRoom46(s,h),0)
})

test('46 old replay orders stay playable across a same-tick Solo migration',()=>{
  const {s,h,slot,action}=setup('AHwe')
  delete s.summonLimit46
  const old=recorder(s,slot)
  assert.equal(command(s,slot,action),undefined)
  old.accepted(action)
  assert.equal(h.mp,2875)
  const legacy=player(old.capture()).seek(0)
  assert.equal(legacy.units.find(u=>u.slot===slot).mp,h.mp)
  assert.equal(legacy.summonLimit46,undefined)
  const live=migrateGame(copy(s))
  const rec=recorder(live,slot,copy(old.data))
  assert.equal(command(live,slot,action),summonFull46)
  step(live,.05);rec.tick()
  const after=player(rec.capture()).seek(1)
  assert.equal(after.summonLimit46,true)
  assert.equal(after.units.find(u=>u.slot===slot).cd[action.index],live.units.find(u=>u.slot===slot).cd[action.index])
})
