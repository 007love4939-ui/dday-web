import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../public/sim.js'
import {think} from '../public/bot.js'
import {safeStep} from '../public/footwork31.js'
import {botView,teamView} from '../public/vision22.js'
import {walkable} from '../public/world.js'

function duel(hero='Emoo',enemy='Uear',tier=4,other){
  const slots=[{id:0,team:0,hero,bot:true,level:tier},{id:5,team:1,hero:enemy}]
  if(other)slots.push({id:1,team:0,hero:other,bot:true,level:4})
  const s=createGame({rules:'classic',size:other?2:1,seed:31,slots})
  s.units=s.units.filter(u=>u.kind==='hero')
  const [h,v,a]=s.units
  for(const u of s.units)Object.assign(u,{x:u===h?0:u===v?275:-235,y:-1952,hp:1500,maxHp:1500,
    level:9,points:0,skillLevels:[0,0,0,0],mp:0,aiShopAt:999,mode:'stop',thinkAt:.05})
  v.target=h.id
  return {s,h,v,a}
}
function decide(s,h,view){
  const queue=[]
  think(s,h,a=>{queue.push(a)},lane=>{queue.push({type:'lane',lane})},view)
  return queue
}
const move=a=>a.type==='move'
const attack=a=>a.type==='attack'

test('An archer releases first, walks during recovery, then turns and fires again',()=>{
  const {s,h,v}=duel()
  let first,walk=0,firstRecovery,next
  for(let j=0;j<90;j++){
    step(s,.05)
    if(!h.swings)assert.equal(h.x,0)
    if(h.swings===1 && !first){first=s.time;firstRecovery=h.attackAt}
    if(h.mode==='move' && h.swings===1){
      assert.ok(!h.windup)
      walk=Math.min(walk,h.x)
    }
    if(h.swings===2){next=s.time;break}
  }
  assert.ok(first && walk< -90 && next>=firstRecovery && next<firstRecovery+.85)
  assert.ok(v.hp<v.maxHp)
})
test('Keep the step through a decision and issue no second move for the same swing',()=>{
  const {s,h}=duel()
  h.attackAt=1.35
  const p=decide(s,h).find(move)
  assert.ok(p.x< -80 && walkable(p.x,p.y))
  h.mode='move';h.goal=p;s.time=.2
  assert.deepEqual(decide(s,h),[])
  assert.equal(h.tactic,'kite')
  s.time=1.25
  assert.ok(decide(s,h).some(attack))
  assert.equal(h.step31,undefined)
})
test('Easy stands to fight, Normal backs off only when hurt, Hard spaces healthy ranged attacks',()=>{
  for(const [tier,ratio,retreat] of [[0,.47,false],[1,.91,false],[1,.47,true],[2,.91,true]]){
    const {s,h,v}=duel('Emoo','Uear',tier)
    h.hp=h.maxHp*ratio;h.attackAt=1.3;v.x=155
    assert.equal(decide(s,h).some(move),retreat)
  }
})
test('No step during windup, root, channel or on a command to attack',()=>{
  for(const status of [{windup:{target:2,releaseAt:.3}},{root:.7},{boltUntil:.4},{portalAt:1},{}]){
    const {s,h,v}=duel()
    h.attackAt=1.2
    if(status.windup)status.windup.target=v.id
    if(!Object.keys(status).length)s.orders[0]={order:'attack',slot:h.slot,until:1}
    Object.assign(h,status)
    assert.equal(decide(s,h).some(move),false)
  }
})
test('An urgent retreat overrides the planned step and healthy allies do not override critical HP',()=>{
  const {s,h}=duel()
  h.attackAt=1.35
  const p=decide(s,h).find(move)
  h.mode='move';h.goal=p
  s.orders[0]={order:'back',slot:h.slot,until:20}
  assert.ok(decide(s,h).some(a=>move(a)&&a.x< -1000))
  assert.equal(h.tactic,'retreat')
  assert.equal(h.step31,undefined)
  h.hp=150;s.orders[0]=null
  assert.ok(decide(s,h).some(a=>move(a)&&a.x< -1000))
})
test('Reject the entire path through a tower or a marked strike, even with a safe endpoint',()=>{
  const {s,h}=duel()
  const p={x:-215,y:h.y}
  const t={kind:'tower',damage:80,x:-110,y:h.y,range:45}
  assert.equal(safeStep(s,h,p,{enemies:[t]}),false)
  assert.equal(safeStep(s,h,p,{enemies:[]}),true)
  s.events.push({x:-115,y:h.y,team:1,radius:45,impactAt:.8})
  assert.equal(safeStep(s,h,p,{enemies:[]}),false)
  assert.equal(safeStep(s,h,{x:0,y:0},{x:99999,y:0},{enemies:[]}),false)
})
test('Pressure, fighter flanking, mage spacing, support cover and tank peel differ',()=>{
  for(const [code,kind,x] of [['Eill','orbit',130],['Hamg','kite',310],['H00S','kite',345],['Emoo','press',565]]){
    const {s,h,v}=duel(code)
    h.attackAt=1.3
    v.x=x
    if(kind==='press')v.hp=230
    const p=decide(s,h).find(move)
    assert.equal(h.tactic,kind,code)
    assert.ok(p && (kind==='orbit'?Math.abs(p.y-h.y)>40:kind==='press'?p.x>0:p.x<0))
  }
  const {s,h,v,a}=duel('Hmkg','Uear',4,'Hamg')
  a.hp=480;v.target=a.id;v.x=135;h.attackAt=1.2
  assert.ok(decide(s,h).some(attack))
  assert.equal(h.tactic,'protect')
})
test('Visible disable opens a counterattack without needing access to enemy cooldowns',()=>{
  const {s,h,v}=duel()
  v.hp=850
  s.events.push({kind:'skill',skill:'stun',team:1,source:v.id,t:0,x:0,y:h.y})
  assert.ok(decide(s,h).some(attack))
  assert.equal(h.tactic,'counter')
  s.time=2
  decide(s,h)
  assert.notEqual(h.tactic,'counter')
})
test('Only a pursuer actually closing on the lure triggers an allied response',()=>{
  const {s,h,v,a}=duel('Emoo','Uear',4,'Hamg')
  h.hp=1100;h.attackAt=1.3
  const p=decide(s,h).find(move)
  assert.equal(h.tactic,'lure')
  assert.ok(p.x<0)
  decide(s,a)
  assert.notEqual(a.tactic,'ambush')
  s.time=.35
  h.x=-115;v.x-=100
  assert.ok(decide(s,a).some(attack))
  assert.equal(a.tactic,'ambush')
  s.fog=true;v.cloakUntil=4
  const visible=botView(s,0)
  assert.equal(visible.units.includes(v),false)
  assert.ok(!decide(visible,a).some(x=>x.target===v.id))
  assert.equal(s.aiTeams[0].trap,undefined)
})
test('JSON replay during recovery matches future movements, attacks and damage',()=>{
  const {s,h}=duel()
  for(let i=0;i<40&&!h.step31;i++)step(s,.05)
  assert.ok(h.step31)
  const restored=JSON.parse(JSON.stringify(s))
  for(let i=0;i<130;i++){step(s,.05);step(restored,.05)}
  assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(restored)))
})

test('An opposing player with sight cannot inspect recovery orders or lure countdowns',()=>{
  const {s,h}=duel()
  s.fog=true
  h.attackAt=1.3
  assert.ok(decide(botView(s,0),h).some(move))
  assert.ok(h.step31)
  const visible=teamView(s,1).units.find(v=>v.id===h.id)
  assert.ok(visible)
  for(const k of ['step31','stepAttack31','lureAfter31','goal'])assert.ok(!(k in visible))
})
