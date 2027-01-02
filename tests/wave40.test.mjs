import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../public/sim.js'
import {think} from '../public/bot.js'
import {botView,teamView} from '../public/vision22.js'
import {HEROES} from '../public/data.js'
import {readWave40,prefer40,tactics40,wavePlan40,observe40} from '../public/wave40.js'
import {spells39} from '../public/creepData39.js'
const defs=new Map(HEROES.map(a=>[a.id,a]))
function battle(){
  const s=createGame({rules:'classic',seed:421,size:1,fog:true,slots:[
    {team:0,id:0,bot:true,hero:'Emoo',level:4},{team:1,id:5,bot:true,hero:'Hmkg',level:4}]})
  s.units=s.units.filter(a=>a.kind==='hero')
  s.time=200
  const [h,v]=s.units
  for(const u of s.units)Object.assign(u,{x:u===h?0:4600,y:-1952,lane:1,homeLane:1,hp:1500,maxHp:1500,level:8,range:530,
    damage:45,stun:0,aiShopAt:1e5,points:0,skillLevels:[0,0,0,0],mode:'guard',castAt:0,attackAt:0,spawnUntil:0})
  const add=(code,team,x,props={})=>{
    const a={code,mapCode:code,id:++s.uid,x,y:h.y,lane:1,team,hp:700,maxHp:700,kind:'creep',
      damage:35,range:150,speed:250,mode:'guard',attackAt:0,target:0,stun:0,mp:600,armor:0,...props}
    s.units.push(a)
    return a
  }
  const choose=()=>{
    const orders=[]
    think(botView(s,h.team),h,a=>{orders.push(a)},lane=>{orders.push({type:'lane',lane})})
    return orders
  }
  const cast=(a,k)=>s.events.push({id:++s.eventId,t:s.time,kind:'skill',team:a.team,source:a.id,x:a.x,y:a.y,skillId:k})
  return {s,h,v,add,choose,cast}
}
test('Wave collides before farming, with immediate last hits exempt',()=>{
  const {h,add,choose}=battle()
  h.level=2
  const f=add('hfoo',0,105)
  const e=add('ugho',1,655)
  assert.ok(choose().some(a=>a.type==='stop'))
  assert.equal(h.tactic,'waitWave')
  f.target=e.id
  e.x=405;e.hp=5
  assert.ok(choose().some(a=>a.target===e.id))
})
test('Withdrawing between hits never cancels an attack windup or a direct order',()=>{
  const {s,h,add,choose}=battle()
  add('hfoo',0,110)
  const e=add('ugho',1,265)
  add('ugho',1,380)
  h.attackAt=s.time+1.3
  h.windup={target:e.id}
  assert.equal(choose().length,0)
  delete h.windup
  s.orders[0]={order:'attack',until:s.time+5,slot:h.slot}
  assert.ok(!choose().some(a=>a.type==='move'))
  s.orders[0]=null
  assert.ok(choose().some(a=>a.type==='move'&&a.x<0))
  assert.equal(h.tactic,'waveStep')
})
test('Unseen bolt timers never help a bot. Two casters get independent windows',()=>{
  const {s,h,add,cast,choose}=battle()
  const a=add('n00U',2,650,{spellImmune39:true}),b=add('n00U',2,670,{spellImmune39:true})
  add('hfoo',0,170)
  Object.defineProperty(a,'ready39',{get(){throw Error('private timer read')}})
  cast(a,'ACtb')
  assert.ok(choose().some(o=>o.type==='move'))
  assert.equal(h.tactic,'waitBolt')
  s.time+=.25
  cast(b,'ACtb')
  assert.ok(choose().some(o=>o.type==='attack'))
  const plan=s.aiTeams[0]
  assert.equal(plan.observed40[a.id+'/ACtb'],200+spells39.ACtb.cd)
  s.events=[]
  s.time=208.1
  choose()
  assert.ok(!plan.observed40[a.id+'/ACtb'])
  assert.ok(plan.observed40[b.id+'/ACtb'])
  assert.ok(!('pause40' in (teamView(s,1).units.find(u=>u.id===h.id)||{})))
})
test('Filtered casts do not leak through fog, observations survive JSON restore and expire',()=>{
  const {s,add,cast}=battle()
  const a=add('n00U',2,4900)
  const plan={}
  cast(a,'ACtb')
  assert.deepEqual(observe40(botView(s,0),plan,defs,0),{})
  s.events=[];s.time++;a.x=105
  cast(a,'ACtb')
  const view=botView(s,0)
  const seen=observe40(view,plan,defs,0)
  assert.equal(seen[a.id+'/ACtb'],209)
  const copy=JSON.parse(JSON.stringify(plan))
  s.events=[];s.time=206
  assert.deepEqual(observe40(botView(s,0),copy,defs,0),seen)
  s.time=210
  assert.deepEqual(observe40(botView(s,0),copy,defs,0),{})
})
test('Draenei healer wins over a normal target, tower lock overrides an escort',()=>{
  const {s,h,add,choose}=battle()
  add('ugho',1,75)
  const healer=add('n00W',2,380)
  assert.ok(choose().some(a=>a.target===healer.id))
  assert.equal(h.tactic,'focusSeer')
  add('hfoo',0,150)
  add('tower',1,555,{kind:'tower',hp:4000,maxHp:4000,range:700,target:h.id,damage:125})
  s.time+=1.5
  assert.ok(choose().some(a=>a.type==='move'&&a.x<0))
  assert.equal(h.tactic,'disengage')
})
test('Only one spare escort, no recall of a defender or Judge group',()=>{
  const {s,h,add}=battle()
  const a=add('Ecen',0,320,{boss:true})
  const other={...h,id:999,x:-800}
  const plan={jobs:{[h.id]:{type:'defend'}}}
  wavePlan40(s,0,[h,other],plan)
  assert.equal(plan.jobs[h.id].type,'defend')
  assert.equal(plan.jobs[other.id].to,a.id)
  plan.jobs={};s.judgeId=800
  wavePlan40(s,0,[h,other],plan)
  assert.deepEqual(plan.jobs,{})
})
test('Protect an allied leader from an attacker before hitting an ordinary creep',()=>{
  const {h,add,choose}=battle()
  const a=add('Ecen',0,350,{boss:true})
  add('ugho',1,100)
  const e=add('ugho',1,410,{target:a.id})
  assert.ok(choose().some(o=>o.target===e.id))
  assert.equal(h.tactic,'protectSiege')
})
test('Storm reserve changes retreat decision only near a pulse',()=>{
  const {s,h,choose}=battle()
  s.skyTear={x:0,y:h.y,castAt:s.time+9,expires:s.time+30}
  h.hp=650
  choose()
  assert.ok(!h.resting)
  s.time+=6
  choose()
  assert.equal(h.tactic,'retreat')
})
test('Spread while recovering around Judge, then hold the attack after lightning',()=>{
  const {s,h,add,cast}=battle()
  const j=add('N010',2,390,{judge:true,boss:true})
  const a=add('hfoo',0,90)
  const ctx={allies:[h,a],enemies:[j],judge:true}
  const plan={}
  h.attackAt=s.time+1
  ctx.wave40=readWave40(s,h,ctx,plan,1,defs)
  const out=[]
  assert.equal(tactics40(s,h,ctx,j,x=>{out.push(x)}),'spreadJudge')
  assert.ok(out[0].x<0)
  s.time++;h.attackAt++
  cast(j,'A044')
  ctx.wave40=readWave40(s,h,ctx,plan,1,defs)
  assert.equal(tactics40(s,h,ctx,j,()=>{}),undefined)
})
test('Classic bots reproduce the same moves and targets after a saved game',()=>{
  const s=createGame({rules:'classic',seed:941,size:1,fog:true,slots:[{team:0,id:0,bot:true},{team:1,id:5,bot:true}]})
  step(s,46)
  const clone=JSON.parse(JSON.stringify(s))
  step(s,7);step(clone,7)
  assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(clone)))
})

test('Expert infers a hero stun window only from a matching public spell and caster',()=>{
  const {s,h,v}=battle()
  Object.assign(v,{code:'Hmkg',x:400,y:h.y})
  Object.defineProperty(v,'cd',{get(){throw Error('private cooldown read')}})
  const ctx={allies:[h],enemies:[v]},plan={}
  const e={id:++s.eventId,t:s.time,source:v.id,team:1,x:v.x,y:v.y,kind:'skill',skill:'stun',index:1,rank:1,skillId:'AHtb'}
  s.events=[{...e,index:0}]
  assert.equal(readWave40(s,h,ctx,plan,1,defs).pursuer,undefined)
  s.time+=.1;s.events=[e]
  ctx.wave40=readWave40(s,h,ctx,plan,1,defs)
  assert.equal(ctx.wave40.pursuer,v)
  assert.ok(prefer40(s,h,ctx,v,400)>0)
  h.difficulty=2
  assert.equal(readWave40(s,h,ctx,plan,1,defs).pursuer,undefined)
  h.difficulty=4;s.time+=12
  assert.equal(readWave40(s,h,ctx,plan,1,defs).pursuer,undefined)
})
test('Easy, Normal, a temporary replacement and a manual order retain their own behaviour',()=>{
  for(const variant of ['easy','normal','replacement','order']){
    const {s,h,add,choose}=battle()
    h.difficulty=variant==='easy'?0:variant==='normal'?1:4
    if(variant==='replacement')h.temporaryBot=true
    if(variant==='order')s.orders[0]={order:'attack',until:s.time+3,slot:0}
    add('n00U',2,615,{spellImmune39:true})
    add('hfoo',0,130)
    choose()
    assert.equal(h.pause40,undefined)
    assert.equal(s.aiTeams[0].observed40,undefined)
  }
})
test('An opposing observer can see the hero but cannot see the Golem pause or team timers',()=>{
  const {s,h,v,add,choose}=battle()
  Object.assign(v,{x:-90,y:h.y})
  add('n00U',2,655,{spellImmune39:true})
  add('hfoo',0,110)
  choose()
  assert.ok(h.pause40)
  const opp=teamView(s,1),unit=opp.units.find(u=>u.id===h.id)
  assert.ok(unit)
  assert.equal(unit.pause40,undefined)
  assert.equal(opp.aiTeams,undefined)
})
