import test from 'node:test'
import assert from 'node:assert/strict'
import {attackTarget,portraitTargets,tapSkillTarget,skillPoint,mobilePreferences} from '../public/mobile19.js'
const hero={kind:'hero',team:0,id:1,x:0,y:0,hp:700,maxHp:1000,range:150}
const opponent=(id,x,hp,maxHp=1000,extra={})=>({...hero,team:1,id,x,hp,maxHp,...extra})
const match={time:10,rules:'classic',units:[
  hero,opponent(2,130,520),opponent(3,300,100,250),opponent(4,500,150,1400),
  opponent(5,90,22,50,{kind:'creep'}),opponent(6,112,5,20,{kind:'tower'}),
  opponent(7,55,4,1000,{team:0}),opponent(8,20,2,1000,{cloakUntil:11}),
  opponent(9,15,1,1000,{spawnUntil:13}),opponent(10,100,0),opponent(11,3,1,1,{invulnerable:true})
]}
const spell={kind:'bolt',range:550}

test('V22 sword and quick casts agree on all four priorities and manual focus',()=>{
  for(const [priority,id] of Object.entries({nearest:2,hp:3,percent:4,any:5})){
    assert.equal(attackTarget(match,hero,null,null,priority).id,id)
    assert.deepEqual(tapSkillTarget(match,hero,spell,null,priority),{target:id})
    assert.equal(attackTarget(match,hero,null,4,priority).id,4)
    assert.equal(tapSkillTarget(match,hero,spell,3,priority).target,3)
    assert.equal(attackTarget(match,hero,'creep',3,priority).id,5)
    assert.equal(attackTarget(match,hero,'tower',3,priority).id,6)
  }
})
test('V22 portraits exclude hidden, dead, allied, protected, and distant units while preserving slot order',()=>{
  assert.deepEqual(portraitTargets(match,hero).map(u=>u.id),[2,3,4])
  const s={...match,units:[opponent(2,1,20,50,{slot:5}),opponent(4,1100,50,50,{slot:2}),opponent(1,1500,10)]}
  assert.deepEqual(portraitTargets(s,hero).map(u=>u.id),[4,2])
  assert.equal(attackTarget(match,hero,null,8,'hp').id,3)
  assert.equal(skillPoint(match,hero,spell,1,0,.035,8).target,5)
})
test('V22 quick cast respects ranges, allies and movement skills',()=>{
  assert.match(tapSkillTarget(match,hero,{...spell,range:450},4).invalid,/ngoài tầm/)
  assert.equal(tapSkillTarget(match,hero,{kind:'heal'},4,'any').target,7)
  assert.deepEqual(tapSkillTarget(match,hero,{kind:'dash'},4),{})
  assert.deepEqual(tapSkillTarget(match,hero,{kind:'aoe',selfCast:true},4),{})
  assert.deepEqual(tapSkillTarget(match,hero,{...spell,targetsStructures:true},6),{target:6})
  assert.deepEqual(tapSkillTarget({...match,units:[hero]},hero,{kind:'aoe'},null),{x:0,y:0})
  assert.ok(tapSkillTarget({...match,units:[hero]},hero,spell,null).invalid)
})
test('V22 preferences migrate legacy control size and bound corrupt values',()=>{
  const initial={mode:'moba',priority:'nearest',portraits:true,size:100}
  const p=mobilePreferences({mode:'moba',size:999,stickOpacity:-12,priority:'constructor',portraits:'no'},initial)
  assert.deepEqual([p.size,p.stickSize,p.stickOpacity,p.priority,p.portraits],[120,120,40,'nearest',true])
  assert.deepEqual(mobilePreferences({mode:'broken'},initial),initial)
  assert.equal(mobilePreferences({mode:'moba',priority:'percent'},initial).priority,'percent')
})
