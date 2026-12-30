import {test} from 'node:test'
import assert from 'node:assert/strict'
import {think} from '../public/bot.js'
import {HEROES} from '../public/data.js'
import {createGame,step} from '../public/sim.js'
import {BASES,walkable} from '../public/world.js'

function board(level=4,rules='classic'){
  return {time:40,units:[],events:[],rules,seed:100,size:3,lanes:[0,1,2],orders:[null,null],level}
}
function unit(s,code,team,x,y,lane=1,extras={}){
  const data=HEROES.find(d=>d.id===code)
  const id=s.units.length+1
  const f={id,team,code,x,y,lane,kind:data?'hero':'creep',hp:1100,maxHp:1100,damage:60,speed:310,
    armor:4,range:data?.range||145,bot:true,difficulty:s.level,slot:team*5+s.units.filter(v=>v.team===team && v.kind==='hero').length,
    hpRegen:0,level:8,mode:'guard',points:0,skillLevels:[3,3,3,1],cd:[0,0,0,0],mp:1200,maxMp:1200,gold:0,wood:0,items:[],
    aiShopAt:90,attackAt:0,castAt:0,target:0,kills:0,deaths:0,stun:0,shield:0,...extras}
  s.units.push(f)
  return f
}
function orders(s,h){
  const out=[]
  think(s,h,a=>{out.push(a)},lane=>{out.push({type:'lane',lane})})
  return out
}
function opener(s,code='Hmkg',props={}){
  return unit(s,code,0,0,-1952,1,{level:2,skillLevels:[1,1,0,0],...props})
}
test('Lane bots protect last hits from healthy duels, combo marks and spell retargeting',()=>{
  for(const tier of [0,1,2,3,4]){
    const s=board(tier), h=opener(s)
    const enemy=unit(s,'Uear',1,115,-1952)
    h.target=h.comboTarget=enemy.id
    h.comboUntil=50
    const shielded=unit(s,'ugho',1,85,-1952,1,{hp:9,shield:150})
    const weak=unit(s,'ugho',1,125,-1952,1,{hp:48})
    const a=orders(s,h)
    assert.equal(h.tactic,'farm')
    assert.equal(a.find(x=>x.type==='attack')?.target,weak.id)
    assert.ok(!a.some(x=>x.type==='cast'))
    weak.hp=shielded.hp=0
    assert.ok(!orders(s,h).some(x=>x.type==='attack'||x.type==='cast'))
  }
})
test('A safe finish is brief and the bot lets a fleeing hero go even with combo focus',()=>{
  const s=board(), h=opener(s), v=unit(s,'Uear',1,260,-1952,1,{hp:65})
  assert.ok(orders(s,h).some(a=>a.type==='attack' && a.target===v.id))
  s.time+=1.2
  const creep=unit(s,'ugho',1,120,-1952,1,{hp:38})
  assert.ok(orders(s,h).some(a=>a.type==='attack' && a.target===creep.id))
  assert.ok(!orders(s,h).some(a=>a.target===v.id))
  s.time+=4
  v.x=670
  assert.ok(!orders(s,h).some(a=>a.target===v.id))
})
test('Early bots will not chase near a hostile tower even if a friendly wave tanks it',()=>{
  const s=board(), h=opener(s,'Hmkg',{x:1160})
  const v=unit(s,'Uear',1,1420,-1952,1,{hp:48})
  const allied=unit(s,'hfoo',0,1510,-1952)
  unit(s,'owtw',1,2048,-1984,1,{kind:'tower',range:720,hp:4000,maxHp:4000,damage:95,target:allied.id})
  const a=orders(s,h)
  assert.ok(!a.some(x=>x.target===v.id))
})
test('Peel for a threatened ally, retaliate under cover, and obey a direct attack order',()=>{
  const s=board(), h=opener(s,'H00S')
  const ally=unit(s,'Hmkg',0,110,-1952,1,{hp:200})
  const v=unit(s,'Uear',1,190,-1952,1,{target:ally.id})
  assert.ok(orders(s,h).some(a=>a.type==='attack' && a.target===v.id))
  assert.equal(h.tactic,'protect')
  v.target=h.id
  unit(s,'hfoo',0,190,-1952)
  assert.ok(orders(s,h).some(a=>a.type==='attack' && a.target===v.id))
  v.target=0
  s.orders[0]={order:'attack',slot:ally.slot,until:52}
  assert.ok(orders(s,h).some(a=>a.type==='attack' && a.target===v.id))
})
test('Step away from ranged harassment, then use a scroll only when safe and available',()=>{
  const s=board(), h=opener(s,'Hmkg',{hp:675})
  const archer=unit(s,'Nbrn',1,465,-1952,1,{range:600,target:h.id})
  unit(s,'ugho',1,100,-1952)
  const a=orders(s,h)
  assert.equal(h.tactic,'yield')
  assert.ok(a.some(x=>x.type==='move' && x.x<0 && x.x>=-450))
  assert.ok(!a.some(x=>x.type==='recall'||x.type==='attack'))
  s.time+=2
  h.hp=195
  assert.ok(orders(s,h).some(x=>x.type==='move' && x.x<0))
  assert.equal(h.tactic,'retreat')
  for(const u of s.units)if(u.team===archer.team)u.x=1600
  assert.ok(orders(s,h).some(x=>x.type==='move' && x.x<0))
  h.items=['hlst','stwp']
  assert.deepEqual(orders(s,h).find(x=>x.type==='use'),{type:'use',index:1,item:'stwp'})
  for(const state of [{temporaryBot:true},{temporaryBot:false,bot:false,auto:true}]){
    Object.assign(h,state)
    const actions=orders(s,h)
    assert.ok(!actions.some(x=>x.type==='use'||x.type==='recall'))
    assert.ok(actions.some(x=>x.type==='move' && x.x<0))
  }
})
test('A nearby hero cannot steal guard aggro between bot decisions after a last hit',()=>{
  const s=createGame({rules:'classic',size:1,seed:33,slots:[
    {id:0,team:0,hero:'Hmkg',bot:true,level:0},{id:5,team:1,hero:'Uear'}
  ]})
  const [a,b]=s.units.filter(u=>u.kind==='hero')
  Object.assign(a,{x:0,y:-1952,thinkAt:1,mode:'attack',target:++s.uid})
  Object.assign(b,{x:80,y:-1952,mode:'stop'})
  s.units.push({id:s.uid,team:1,kind:'creep',hp:0,x:110,y:-1952})
  step(s,.65)
  assert.equal(a.target,0)
  assert.equal(b.hp,b.maxHp)
})
test('Mirrored bots wait for the first wave in Classic and farm on all three lanes',()=>{
  const slots=[0,1].flatMap(team=>Array.from({length:3},(_,i)=>({id:team*5+i,team,bot:true})))
  const s=createGame({slots,size:3,rules:'botbattle',seed:103})
  const bots=s.units.filter(u=>u.kind==='hero')
  step(s,14.9)
  assert.ok(bots.every(h=>h.target===0 && h.tactic==='rally' && h.hp===h.maxHp))
  assert.equal(s.botStats.duel,undefined)
  const seen=new Set()
  for(let t=0;t<150;t++){
    step(s,.25)
    for(const h of bots)if(h.tactic==='farm')seen.add(h.slot)
  }
  assert.equal(seen.size,6)
  assert.ok(bots.some(h=>h.farm>0))
})

test('Low HP ally receives priority healing even before an offensive ultimate',()=>{
  const s=board(), support=unit(s,'H00S',0,0,-1952)
  const ally=unit(s,'Hmkg',0,160,-1952,1,{hp:190,bot:false})
  unit(s,'Uear',1,250,-1952,1,{target:ally.id})
  const a=orders(s,support)
  assert.equal(a.find(v=>v.type==='cast')?.target,ally.id)
  assert.equal(s.botStats.save,1)
  assert.equal(support.tactic,'protect')
})
test('Control initiates a combo, another stun is withheld while one is active',()=>{
  const s=board(), me=unit(s,'Hmkg',0,0,-1952), enemy=unit(s,'Uear',1,150,-1952)
  const first=orders(s,me).find(v=>v.type==='cast')
  assert.equal(first.index,1)
  assert.equal(first.target,enemy.id)
  enemy.stun=1.1
  s.time+=.3
  const second=orders(s,me).find(v=>v.type==='cast')
  assert.equal(second.index,0) // Thunder Clap follows Storm Bolt without stacking stuns
  assert.equal(s.botStats.combo,1)
})
test('Bot waits outside a tower, pushes with a wave, exits on tower lock',()=>{
  const s=board(), me=unit(s,'Hmkg',0,1200,-1952)
  const tower=unit(s,'owtw',1,2048,-1984,1,{kind:'tower',range:720,hp:4000,maxHp:4000,damage:90})
  assert.ok(orders(s,me).some(a=>a.type==='stop'))
  assert.equal(me.tactic,'hold')
  const creep=unit(s,'hfoo',0,1700,-1984)
  tower.target=creep.id
  assert.ok(orders(s,me).some(a=>a.type==='attack' && a.target===tower.id))
  tower.target=me.id
  me.x=1500
  assert.ok(orders(s,me).some(a=>a.type==='move' && a.x<me.x))
  assert.equal(me.tactic,'disengage')
})
test('Expert flanks a wounded lone hero, grouping order overrides the hunt',()=>{
  const s=board(3), me=unit(s,'Eill',0,-480,450,0)
  unit(s,'Uear',1,60,-1952,1,{hp:490})
  const captain=unit(s,'Hamg',0,-900,410,0,{bot:false})
  assert.ok(orders(s,me).some(a=>a.type==='move' && a.y<-1000))
  assert.equal(me.tactic,'gank')
  s.orders[0]={order:'follow',slot:captain.slot,until:55}
  captain.x=-1800
  assert.ok(orders(s,me).some(a=>a.type==='move' && a.x<-1400))
  assert.equal(me.tactic,'follow')
})
test('Threat to the castle sends back one reserve and keeps another lane active',()=>{
  const s=board(3), hero=unit(s,'Hmkg',0,0,-1952), other=unit(s,'H001',0,1200,280,0)
  unit(s,'ugho',1,BASES[0][0]+335,BASES[0][1])
  assert.ok(orders(s,hero).some(a=>a.type==='move' && a.x<0))
  hero.items=['stwp']
  assert.ok(orders(s,hero).some(a=>a.type==='use' && a.item==='stwp'))
  assert.equal(hero.tactic,'defend')
  assert.ok(orders(s,other).some(a=>a.type==='lane' && a.lane===0))
})
test('Legend changes build against physical attackers while expert keeps role',()=>{
  for(const level of [3,4]){
    const s=board(level), me=unit(s,'H001',0,0,-1952)
    unit(s,'Nbrn',1,2800,-1900)
    orders(s,me)
    assert.equal(s.aiTeams[0].builds[me.id],level===4?'tank':undefined)
  }
})
test('Hard avoids a marked area, movement persists until the impact',()=>{
  const s=board(2), h=unit(s,'Hamg',0,0,-1952)
  s.events.push({team:1,kind:'skill',radius:250,impactAt:s.time+.6,x:-160,y:-1952})
  const evasion=orders(s,h).find(a=>a.type==='move')
  assert.ok(evasion.x>0 && walkable(evasion.x,evasion.y))
  h.mode='move'
  s.time+=.3
  assert.deepEqual(orders(s,h),[])
  assert.equal(s.botStats.dodge,1)
})
test('Survival guards Light and intercepts waves, practice dummy remains still',()=>{
  const s=board(0,'survival'), h=unit(s,'Hmkg',0,-2750,-1952)
  const first=orders(s,h).at(-1)
  assert.equal(first.type,'move')
  assert.ok(first.x>-2750 && first.x<-1950 && walkable(first.x,first.y))
  assert.equal(h.tactic,'guard')
  s.time+=2
  unit(s,'ugho',1,-1120,-1952)
  assert.ok(orders(s,h).some(a=>a.type==='move' && a.x>-2200))
  assert.equal(h.tactic,'defend')
  const t=board(4,'training'), dummy=unit(t,'Uear',1,0,-1952,1,{dummy:true})
  assert.deepEqual(orders(t,dummy),[])
})
test('Unspecified bots default to Legend while explicit Easy and hero level stay intact',()=>{
  const slots=[{id:0,team:0,bot:true,hero:'Hmkg'},{id:5,team:1,bot:true,hero:'Uear',level:0}]
  const s=createGame({slots,seed:103,size:1})
  const heroes=s.units.filter(u=>u.kind==='hero')
  assert.deepEqual(heroes.map(h=>h.difficulty),[4,0])
  assert.deepEqual(heroes.map(h=>h.level),[1,1])
})

test('All five tiers buy, fight and reproduce exactly after a JSON snapshot',()=>{
  for(let tier=0;tier<=4;tier++){
    const slots=[0,1].map(team=>({id:team*5,team,bot:true,hero:team?'Uear':'Hmkg',level:tier}))
    const s=createGame({slots,seed:103,level:tier,rules:'fast',size:1})
    step(s,14.3)
    const heroes=s.units.filter(u=>u.kind==='hero')
    assert.ok(heroes.every(h=>h.difficulty===tier && h.items.length && Number.isFinite(h.thinkAt)))
    const copy=JSON.parse(JSON.stringify(s))
    step(s,11.5)
    step(copy,11.5)
    assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(copy)))
    assert.ok(s.botStats.spell && s.botStats.buy)
  }
})
