import assert from 'node:assert/strict'
import { test } from 'node:test'
import {createGame,step} from '../public/sim.js'

test('Matched seats on both sides receive the same first AI decision time',()=>{
  const slots=[0,1].flatMap(team=>Array.from({length:5},(_,i)=>({id:team*5+i,team,bot:true,level:3})))
  const s=createGame({size:5,rules:'classic',seed:199019,slots})
  const heroes=s.units.filter(u=>u.kind==='hero')
  for(let i=0;i<5;i++)assert.equal(heroes.find(h=>h.slot===i).thinkAt,heroes.find(h=>h.slot===i+5).thinkAt)
})

function hit(rules,team,time,towers) {
  const s=createGame({seed:11,size:1,rules})
  s.time=time
  s.nextWave=s.nextIncome=s.nextRegular=s.nextPulse=1e6
  s.phase=99
  const fort=s.units.find(u=>u.team===team&&u.kind==='base')
  if(!towers)s.units=s.units.filter(u=>u.kind!=='tower'||u.spawner)
  s.units.push({kind:'creep',team:1-team,id:++s.uid,x:fort.x,y:fort.y+20,hp:1e5,maxHp:1e5,armor:0,
    target:fort.id,mode:'attack',range:300,damage:1000,attackAt:0,castAt:0,speed:0,code:'hfoo'})
  step(s,.05)
  return fort.maxHp-fort.hp
}

test('Siege protection is symmetric, loses strength over time and depends on live towers',()=>{
  for(const rules of ['random','botbattle','fast']){
    const late=rules==='fast'?480:1770
    const early=hit(rules,0,1,true)
    assert.ok(early>0)
    assert.equal(early,hit(rules,1,1,true))
    assert.ok(early<hit(rules,1,1,false))
    assert.ok(early<hit(rules,0,late,true))
    assert.ok(hit(rules,0,late,true)<hit(rules,0,late,false))
  }
  for(const rules of ['custom','mid'])assert.equal(hit(rules,0,1,true),hit(rules,1,1,false))
})
