import test from 'node:test'
import assert from 'node:assert/strict'
import {stickGoal,targets,skillPoint,attackTarget,lastHit,dragTarget} from '../public/mobile19.js'
import {walkable,BOUNDS} from '../public/world.js'

const h={kind:'hero',id:1,team:0,hp:500,x:-3908,y:-1920,speed:310}
const enemy=(kind,id,dx,dy=0,team=1)=>({kind,id,hp:100,team,x:h.x+dx,y:h.y+dy})
const s={units:[h,enemy('hero',2,400),enemy('creep',3,-90),enemy('tower',4,1200),enemy('base',5,900),enemy('hero',6,-90,10,0),enemy('hero',7,2000),{...enemy('hero',8,10),hp:0}]}

test('Joystick has a dead zone and its goals remain on walkable terrain',()=>{
  assert.equal(stickGoal(h,0,.01),null)
  assert.equal(stickGoal(h,Infinity,0),null)
  assert.equal(stickGoal(h,NaN,1),null)
  const p=stickGoal(h,1,0)
  assert.ok(p.x>h.x && p.y===h.y)
  assert.ok(p.x<=h.x+145)
  assert.equal(stickGoal({x:BOUNDS[0]+2,y:h.y},-1,0),null)
  let valid=0
  for(let i=0;i<1500;i++){
    const u={x:Math.cos(i)*5900,y:Math.sin(i)*2700-1792}
    if(!walkable(u.x,u.y))continue
    const goal=stickGoal(u,Math.cos(i*3),Math.sin(i*3))
    if(goal){assert.ok(walkable(goal.x,goal.y));valid++}
  }
  assert.ok(valid>50)
})
test('Mobile targeting separates living nearby enemy heroes, troops and buildings',()=>{
  assert.deepEqual(targets(s,h,'hero').map(u=>u.id),[2])
  assert.deepEqual(targets(s,h,'creep').map(u=>u.id),[3])
  assert.deepEqual(targets(s,h,'tower').map(u=>u.id),[5,4])
  assert.deepEqual(targets(s,h).map(u=>u.id),[3,2,5,4])
})
test('Sword follows a manual lock, then favors heroes, minions and structures in order',()=>{
  assert.equal(attackTarget(s,h).id,2)
  assert.equal(attackTarget(s,h,null,3).id,3)
  assert.equal(attackTarget(s,h,null,8).id,2)
  assert.equal(attackTarget(s,h,'tower',2).id,5)
  const wave={time:2,units:s.units.map(u=>u.id===2?{...u,spawnUntil:3}:u)}
  assert.equal(attackTarget(wave,h).id,3)
  const forts={units:wave.units.filter(u=>['base','tower'].includes(u.kind))}
  assert.equal(attackTarget(forts,h).id,5)
  assert.equal(attackTarget(forts,h,'creep'),undefined)
  assert.equal(attackTarget({units:[h,enemy('hero',11,90)]},h,'tower'),undefined)
  assert.equal(attackTarget({units:[h,{...enemy('tower',9,20),invulnerable:true}]},h),undefined)
})
test('Minion strike estimates a finishing hit after armor and shield and respects reach',()=>{
  const hero={...h,range:160,damage:110}
  const shielded={...enemy('creep',11,42),hp:60,armor:10,shield:12}
  const close={...enemy('creep',12,150),hp:70,armor:10}
  const weak={...enemy('creep',13,300),hp:1}
  assert.equal(lastHit(hero,shielded),false)
  // 110 / (1 + 10 × 0.06) = 68.75, rounded to 69.
  assert.equal(lastHit(hero,close),false)
  close.hp=69
  assert.equal(lastHit(hero,close),true)
  assert.equal(lastHit({...hero,buff:3,bonus:.5},shielded),true)
  const list={units:[shielded,close,weak]}
  assert.equal(attackTarget(list,hero,'creep').id,12)
  close.hp=0
  assert.equal(attackTarget(list,hero,'creep').id,13)
  weak.hp=0
  assert.equal(attackTarget(list,hero,'creep').id,11)
})
test('Sword aiming uses projected directions, dead zone and direct selection',()=>{
  const view={project:(x,y)=>({x:200-(x-h.x)/5,y:100-(y-h.y)/5})}
  const origin={x:700,y:320}
  const aim=(x,y)=>dragTarget(s,h,view,origin,{x,y},95)?.id
  assert.equal(aim(705,321),undefined)
  assert.equal(aim(675,320),2)
  assert.equal(aim(724,320),3)
  assert.equal(aim(700,260),undefined)
  assert.equal(aim(218,100),3)
})
test('Drag casts honor enemy, allied, jump and area targeting rules',()=>{
  const point=(kind,x,y)=>skillPoint(s,h,{kind},x,y,1,null)
  assert.equal(point('stun',1,0).target,2)
  assert.equal(point('bolt',-1,0).target,3)
  assert.equal(point('heal',-1,0).target,6)
  assert.equal(point('heal',1,0).target,1)
  assert.deepEqual(point('aoe',1,0),{x:h.x+799,y:h.y,range:800,radius:335})
  assert.equal(point('dash',1,0).x,h.x+619)
  assert.equal(skillPoint({units:[h]},h,{kind:'bolt'},1,0,.5,null).invalid,'Không có mục tiêu trong tầm')
})
