import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,command,step,migrateGame} from '../public/sim.js'
import {recorder,player} from '../public/replay24.js'
import {canControl44,cargoCost44,used44,capacity44,parseSquad44} from '../public/squad44.js'
import {teamView} from '../public/vision22.js'
import {walkable} from '../public/world.js'

const copy=s=>JSON.parse(JSON.stringify(s))
const dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
function game(fog=false){
  const s=createGame({seed:44,size:2,rules:'classic',fog,slots:[
    {team:0,id:0,hero:'Hamg'},{team:0,id:1},{team:1,id:5}]})
  const h=s.units.find(u=>u.slot===0),enemy=s.units.find(u=>u.slot===5)
  h.gold=20000;h.wood=200
  const buy=(item,site='nmer')=>{
    const err=command(s,0,{type:'market30',site,item})
    assert.equal(err,undefined,item+' '+err)
    return s.units.at(-1)
  }
  const order=(op,units,rest={})=>command(s,0,{type:'squad44',op,ids:units.map(u=>u.id),...rest})
  return {s,h,enemy,buy,order}
}

test('44 seat ownership is atomic, including same team, dead, stationary and duplicate ids',()=>{
  const {s,h,enemy,buy,order}=game()
  const u=buy('nfgb'),t=buy('nftb')
  assert.ok(canControl44(h,u))
  assert.ok(!canControl44(h,{...u,speed:0}))
  assert.ok(!canControl44(h,{...u,hp:0}))
  for(const x of [h,enemy,u,{id:99999}])assert.ok(order('stop',[u,x]))
  for(const slot of [1,5])assert.ok(command(s,slot,{type:'squad44',op:'stop',ids:[u.id],owner:h.id,slot:0}))
  assert.ok(order('lane',[u],{lane:3}))
  assert.ok(order('move',[u],{x:100000,y:0}))
  assert.ok(order('move',[u],{x:0,y:NaN}))
  assert.ok(order('attack',[u],{target:t.id}))
  assert.equal(u.mode,'lane')
  assert.equal(order('stop',[u,t]),undefined)
  assert.deepEqual([u.mode,t.mode],['stop','stop'])
  assert.equal(parseSquad44({op:'stop',ids:Array.from({length:25},(_,i)=>i+1)}),undefined)
  assert.deepEqual(parseSquad44({op:'follow',ids:[u.id],owner:h.id,team:1}),{type:'squad44',op:'follow',ids:[u.id]})
  s.rules='fast'
  assert.ok(order('follow',[u]))
})

test('44 Jaina summon and mercenary move apart, follow hero and resume a different lane',()=>{
  const {s,h,order,buy}=game()
  const u=buy('nfgb')
  assert.equal(command(s,0,{type:'upgrade',index:1}),undefined)
  assert.equal(command(s,0,{type:'cast',index:1,x:h.x,y:h.y}),undefined)
  const a=s.units.at(-1)
  assert.ok(a.owner===h.id&&canControl44(h,a))
  Object.assign(a,{x:-1020,y:-1952})
  Object.assign(u,{x:-995,y:-1872})
  const goal={x:-630,y:-1952}
  assert.equal(order('move',[a,u],goal),undefined)
  step(s,3)
  assert.ok(dist(a,goal)<5&&dist(u,a)>20&&dist(u,a)<120)
  assert.equal(a.mode,'stop')
  assert.equal(order('follow',[a,u]),undefined)
  Object.assign(h,{x:0,y:-1952,mode:'stop'})
  step(s,4)
  assert.ok(dist(a,h)<200&&dist(u,h)<200)
  assert.equal(order('lane',[a,u],{lane:2}),undefined)
  step(s,.2)
  assert.ok(a.lane===2&&u.lane===2&&u.mode==='lane'&&Number.isInteger(u.waypoint))
})

test('44 attack obeys fog, detection and new orders cancel pending swings',()=>{
  const {s,h,enemy,buy,order}=game(true)
  const u=buy('nfgb')
  Object.assign(u,{x:0,y:-1952})
  const hit=()=>order('attack',[u],{target:enemy.id})
  assert.ok(hit())
  Object.assign(enemy,{x:70,y:-1952,mode:'stop',cloakUntil:9})
  assert.ok(hit())
  enemy.cloakUntil=0
  assert.equal(hit(),undefined)
  step(s,.1)
  assert.ok(u.windup)
  assert.equal(order('stop',[u]),undefined)
  assert.equal(u.windup,undefined)
  step(s,.55)
  assert.equal(enemy.hp,enemy.maxHp)
  assert.equal(hit(),undefined)
  step(s,1.1)
  assert.ok(enemy.hp<enemy.maxHp)
  enemy.cloakUntil=10
  step(s,.1)
  assert.equal(u.mode,'stop')
  assert.equal(h.target,0)
})

test('44 workers repair one specified structure and respect the global repair switch',()=>{
  const {s,h,order,buy}=game()
  s.time=301
  const u=buy('hpea')
  const b=s.units.find(v=>v.kind==='base'&&v.team===0)
  const t=s.units.find(v=>v.kind==='tower'&&v.team===0&&!v.invulnerable&&v.code==='hgtw'&&!(v.approach>115))
  assert.ok(t)
  b.hp-=900;t.hp-=500
  Object.assign(u,{x:t.x+55,y:t.y})
  const repair=()=>order('repair',[u],{target:t.id})
  assert.equal(repair(),undefined)
  step(s,.05)
  assert.equal(u.target,t.id)
  assert.ok(t.hp>t.maxHp-500)
  assert.ok(h.repairGold>0||h.gold<19600)
  assert.equal(order('stop',[u]),undefined)
  assert.equal(u.repair44,undefined)
  h.pauseRepairs=true
  assert.ok(repair())
  h.pauseRepairs=false
  s.noRepair=true
  assert.ok(repair())
})

test('44 sapper only blows up after reaching a ground target',()=>{
  const {s,buy,enemy,order}=game()
  const u=buy('ngsp','nefm')
  Object.assign(u,{x:-150,y:-1952})
  Object.assign(enemy,{x:0,y:-1952,mode:'stop',flying:true})
  const hit=()=>order('attack',[u],{target:enemy.id})
  assert.ok(hit())
  delete enemy.flying
  assert.equal(order('stop',[u]),undefined)
  step(s,.25)
  assert.ok(u.hp>0)
  assert.equal(hit(),undefined)
  step(s,.6)
  assert.equal(u.hp,0)
  assert.ok(enemy.hp<enemy.maxHp)
})

test('44 Zeppelin checks admissibility, reservation capacity and ownership before boarding',()=>{
  const {s,h,buy,order}=game()
  const z=buy('nC09'),a=buy('nfgb'),b=buy('nftb'),c=buy('nftb')
  const passengers=[a,b,buy('ocat'),buy('ocat'),buy('ocat')]
  const load=group=>order('load',group,{target:z.id})
  assert.equal(capacity44,8)
  assert.equal(cargoCost44(passengers.at(-1)),2)
  for(const bad of [h,z,buy('nhrw'),buy('ngsp','nefm')])assert.ok(load([bad]))
  assert.ok(load([...passengers,c]))
  assert.equal(load(passengers),undefined)
  assert.ok(load([c]))
  step(s,.05)
  assert.equal(used44(z),8)
  assert.equal(z.cargo39.length,5)
  assert.ok(passengers.every(p=>!s.units.includes(p)))
  assert.ok(order('move',[a],{x:0,y:-1952}))
  assert.ok(load([c]))
  assert.ok(command(s,1,{type:'squad44',op:'unload',ids:[z.id]}))
  assert.equal(order('unload',[z]),undefined)
  step(s,.05)
  assert.equal(used44(z),0)
  for(const p of passengers){
    assert.equal(s.units.filter(u=>u.id===p.id).length,1)
    assert.ok(walkable(p.x,p.y))
    assert.equal(p.mode,'stop')
  }
})

test('44 a distant pickup walks, cargo stays hidden on the opposing fog snapshot, expiry is preserved',()=>{
  const {s,enemy,buy,order}=game(true)
  const z=buy('nC09'),u=buy('nftb')
  Object.assign(z,{x:0,y:-1952})
  Object.assign(enemy,{x:250,y:-1952,mode:'stop'})
  Object.assign(u,{x:-420,y:-1952,expires:3})
  assert.equal(order('load',[u],{target:z.id}),undefined)
  step(s,.2)
  assert.equal(used44(z),0)
  step(s,1.7)
  assert.equal(used44(z),1)
  const view=teamView(s,1)
  assert.ok(!view.units.some(v=>v.id===u.id))
  assert.equal(view.units.find(v=>v.id===z.id).cargo39,undefined)
  assert.equal(used44(teamView(s,0).units.find(v=>v.id===z.id)),1)
  step(s,1.2)
  assert.equal(used44(z),0)
  assert.ok(!s.units.includes(u))
  assert.ok(order('unload',[z]))
})

test('44 save and replay resume a flight deterministically and unload only at destination',()=>{
  const {s,buy}=game()
  const z=buy('nC09'),u=buy('nfgb')
  const r=recorder(s,0)
  function issue(op,v,extra={}){
    const action={type:'squad44',op,ids:[v.id],...extra}
    assert.equal(command(s,0,action),undefined)
    r.accepted(action)
  }
  function run(n){while(n--){step(s,.05);r.tick()}}
  issue('load',u,{target:z.id})
  run(3)
  issue('unload',z,{x:-2460,y:-1952})
  run(7)
  assert.equal(used44(z),1)
  const clone=copy(s)
  migrateGame(clone)
  run(75)
  for(let i=0;i<75;i++)step(clone,.05)
  assert.ok(s.units.includes(u)&&Math.abs(u.x+2460)<90)
  const p=player(copy(r.capture()))
  assert.deepEqual(copy(p.seek(85)),copy(s))
  assert.deepEqual(copy(clone.units.find(v=>v.id===u.id)),copy(u))
})

test('44 changing a carrier order cancels pending pickup and its previous reservation',()=>{
  const {s,buy,order}=game()
  const z=buy('nC09'),u=buy('nftb')
  u.x+=400
  assert.equal(order('load',[u],{target:z.id}),undefined)
  assert.equal(order('follow',[z]),undefined)
  assert.equal(u.mode,'stop')
  step(s,.25)
  assert.equal(used44(z),0)
  assert.equal(order('load',[u],{target:z.id}),undefined)
  u.stopUntil41=s.time+2
  Object.assign(u,{x:z.x,y:z.y})
  step(s,.05)
  assert.equal(used44(z),0)
  assert.ok(order('stop',[u]))
  delete u.stopUntil41
  step(s,.05)
  assert.equal(used44(z),1)
})

test('44 Zeppelin hit by a lethal weapon ejects each passenger once, applying the map crash penalty',()=>{
  const {s,buy,order,enemy}=game()
  const z=buy('nC09'),u=buy('nftb')
  assert.equal(order('load',[u],{target:z.id}),undefined)
  step(s,.05)
  assert.equal(used44(z),1)
  z.hp=1
  Object.assign(enemy,{x:z.x+55,y:z.y,mode:'attack',target:z.id,facing:Math.PI})
  // Inspect the crash tick itself, before the next passive regeneration.
  for(let n=0;n<60&&z.hp>0;n++)step(s,.05)
  assert.equal(z.hp,0)
  assert.equal(used44(z),0)
  assert.equal(s.units.filter(v=>v.id===u.id).length,1)
  assert.ok(u.stun>0)
  assert.equal(u.hp,u.maxHp*.9)
})
