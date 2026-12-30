import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../public/sim.js'
import { think } from '../public/bot.js'
function setup(team) {
  const slots=[0,1].flatMap(team=>[0,1].map(i=>({id:team*5+i,team,bot:true,level:4})))
  const s=createGame({rules:'classic',seed:205,size:2,slots,fog:true})
  s.time=3300
  s.units=s.units.filter(u=>u.kind==='base'||u.kind==='hero'&&u.team===team)
  const own=s.units.find(u=>u.kind==='base'&&u.team===team)
  const away=s.units.find(u=>u.kind==='base'&&u.team!==team)
  const [guard,carry]=s.units.filter(u=>u.kind==='hero')
  const dir=team?-1:1
  for(const [i,h] of [guard,carry].entries())
    Object.assign(h,{x:own.x+dir*(200+i*4500),y:own.y,level:21,hp:4400,maxHp:4400,aiShopAt:1e6,points:0})
  for(let i=0;i<4;i++)s.units.push({kind:'creep',id:++s.uid,team:1-team,x:own.x+dir*(1150+i*20),y:own.y,lane:1,hp:600,maxHp:600,range:120,damage:45})
  const actions=[]
  function decide(){
    s.time+=2
    think(s,carry,c=>{actions.push(c)},()=>{})
    return s.aiTeams[team].jobs
  }
  return {s,own,away,guard,carry,actions,decide}
}
test('With both lanes open a single defender covers a small wave for either side in 2v2',()=>{
  for(const team of [0,1]){
    const {guard,carry,away,actions,decide}=setup(team)
    const jobs=decide()
    assert.equal(jobs[guard.id].type,'defend')
    assert.equal(jobs[carry.id].to,away.id)
    assert.equal(jobs[carry.id].finish,true)
    assert.ok(actions.some(c=>c.type==='move'))
  }
})
test('A wounded keep, an absent defender or an invulnerable objective cancels the push',()=>{
  for(const cause of ['wounded','alone','invulnerable','danger']){
    const {s,own,away,guard,carry,decide}=setup(0)
    if(cause==='wounded')own.hp=own.maxHp*.44
    if(cause==='alone')guard.hp=0
    if(cause==='invulnerable')away.invulnerable=true
    if(cause==='danger')Object.assign(s.units.at(-1),{siege:true,x:own.x+300})
    assert.equal(decide()[carry.id]?.type,'defend',cause)
  }
})

test('Both bots approach a reachable forward tower before the castle and ignore rear towers',()=>{
  for(const team of [0,1]){
    const {s,guard,carry,away,decide}=setup(team)
    s.units=s.units.filter(u=>u.kind!=='creep')
    const dir=team?-1:1
    const front={id:++s.uid,team:1-team,kind:'tower',x:away.x-dir*870,y:away.y,hp:2400,maxHp:6000,range:700,damage:70,lane:1}
    const rear={...front,id:++s.uid,x:away.x+dir*300,hp:1}
    s.units.push(rear,front)
    const plan=decide()
    for(const h of [guard,carry])assert.equal(plan[h.id].to,front.id)
    front.x=away.x-dir*510
    assert.equal(decide()[carry.id].to,away.id)
    front.hp=0
    assert.equal(decide()[carry.id].to,away.id)
  }
})
