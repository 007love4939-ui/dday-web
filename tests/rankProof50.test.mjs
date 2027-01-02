import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,command} from '../public/sim.js'
import {clearAuto} from '../public/auto35.js'
import {validate50,verify50} from '../rankProof50.mjs'

const rejected={code:'RANK_INVALID'}

function fixture(mode='solo',rules='fast'){
  const slots=[{id:0,team:0,hero:'Hmkg',level:4,bot:rules==='botbattle',name:'An'},
    {id:5,team:1,hero:'Uear',level:4,bot:mode==='solo' || rules==='botbattle',name:'An'}]
  if(rules==='survival')slots.pop()
  return {config:{mode,size:1,rules,seed:1,fog:false,slots},slot:rules==='botbattle'?-1:0,
    pick:rules==='botbattle'?0:null,ticks:0,orders:[]}
}

// Drive a normal game without test commands, save checkpoints or direct
// alterations to combat stats. The only seat changes are server handoffs.
function finish(proof){
  const s=createGame(proof.config)
  let index=0
  for(;s.winner===null && proof.ticks<76000;proof.ticks++){
    while(proof.orders[index]?.[0]===proof.ticks){
      const [,id,a]=proof.orders[index++]
      if(a.type==='takeover50'){
        const h=s.units.find(h=>h.kind==='hero' && h.slot===id)
        h.bot=a.enabled
        clearAuto(h)
        h.temporaryBot=a.temporary
        h.thinkAt=0
        if(!a.enabled)command(s,id,{type:'stop'})
      }else assert.equal(command(s,id,a),undefined)
    }
    step(s,.05)
  }
  assert.notEqual(s.winner,null)
  assert.equal(index,proof.orders.length)
  return s
}

test('Rank starts accept normal rosters, locked-seat gaps and predictions only for full Bot matches',async()=>{
  for(const rules of ['classic','fast','mid','random','survival','botbattle']){
    const p=fixture('solo',rules)
    assert.equal(validate50(p),true)
  }
  const p=fixture('lan')
  p.config.slots[1].id=7
  assert.equal(validate50({...p,slot:7}),true)
  await assert.rejects(verify50(p),rejected)
  const bots=fixture('online','botbattle')
  for(const pick of [null,undefined,2,-1,'1'])assert.throws(()=>validate50({...bots,pick}),rejected)
  assert.throws(()=>validate50({...bots,slot:0}),rejected)
  bots.config.slots[0].bot=false
  assert.throws(()=>validate50(bots),rejected)
})

test('Custom, training, spectators, test flags, injected saved state and submitted scores are ineligible',()=>{
  const p=fixture()
  for(const rules of ['custom','training','test','watchClassic40','replay','cheat','constructor']){
    assert.throws(()=>validate50({...p,config:{...p.config,rules}}),rejected)
  }
  for(const key of ['dummy','freeCast','test','cheat','watchClassic40','replay','spectator','settings',
    'winner','win','initial','state','kills','score','points','ordersFromSave']){
    assert.throws(()=>validate50({...p,[key]:true}),rejected)
    assert.throws(()=>validate50({...p,config:{...p.config,[key]:true}}),rejected)
    const q=fixture()
    q.config.slots[0][key]=true
    assert.throws(()=>validate50(q),rejected)
  }
  for(const bad of [{id:1},{team:1},{bot:true},{level:5},{hero:'Uear'},{hero:'invalid'}]){
    const q=fixture()
    Object.assign(q.config.slots[0],bad)
    assert.throws(()=>validate50(q),rejected)
  }
  assert.throws(()=>validate50({...p,pick:0}),rejected)
  assert.throws(()=>validate50({...p,slot:5}),rejected)
  assert.throws(()=>validate50(fixture('lan','survival')),rejected)
})

test('Proof limits, command filtering, ownership and takeover transitions are enforced before simulation',()=>{
  const p={...fixture(),ticks:3}
  for(const ticks of [-1,1.5,216001,Infinity])assert.throws(()=>validate50({...p,ticks}),rejected)
  for(const a of [
    {type:'training',option:'level'},{type:'test'},{type:'cheat'},{type:'auto',gold:1},
    {type:'takeover50',enabled:true,temporary:true},{type:'move',x:NaN,y:0},
    {type:'squad44',ids:[1,1],op:'follow'},{type:'cast',index:12},
    {type:'classicShop',op:'transfer',target:5,gold:-1,wood:0}
  ])assert.throws(()=>validate50({...p,orders:[[1,0,a]]}),rejected)
  const a={type:'auto'}
  for(const orders of [[[0,5,a]],[[3,0,a]],[[2,0,a],[1,0,a]],[[0,0,a,true]],new Array(100001)]){
    assert.throws(()=>validate50({...p,orders}),rejected)
  }
  const q={...fixture('lan'),ticks:3}
  const away=[0,5,{type:'takeover50',enabled:true,temporary:true}]
  const left=[1,5,{type:'takeover50',enabled:true,temporary:false}]
  const back=[2,5,{type:'takeover50',enabled:false,temporary:false}]
  assert.equal(validate50({...q,orders:[away,back,[2,5,a]]}),true)
  assert.equal(validate50({...q,orders:[away,left]}),true)
  for(const orders of [[away,[1,5,a]],[away,left,back]]){
    assert.throws(()=>validate50({...q,orders}),rejected)
  }
  assert.throws(()=>validate50({...q,slot:5,orders:[away,left]}),rejected)
})

test('Only a complete game with executable orders can produce a rank result',async()=>{
  const p=fixture()
  p.config.slots[0].hero='Hamg'
  p.orders=[[0,0,{type:'upgrade',index:1,expectedRank:0}],[0,0,{type:'cast',index:1}]]
  const s=finish(p)
  const result=await verify50(p)
  const hero=s.units.find(u=>u.slot===0)
  assert.equal(result.win,s.winner===0)
  assert.equal(result.heroId,hero.code)
  assert.equal(result.time,s.time)
  assert.equal(result.maxSummons,1)
  assert.equal(result.earned,hero.earned)
  assert.equal(result.damageDone,Math.floor(hero.damageDone))
  assert.deepEqual(result.score,s.score)
  for(const ticks of [p.ticks-1,p.ticks+1])await assert.rejects(verify50({...p,ticks}),rejected)
  await assert.rejects(verify50({...p,orders:p.orders.slice(1)}),rejected)
})

test('LAN reconnect, Auto and concurrent claims with repeated names retain separate server-derived stats',async()=>{
  const p=fixture('lan')
  p.orders=[
    [0,0,{type:'auto'}],
    [0,5,{type:'takeover50',enabled:true,temporary:true}],
    [4800,5,{type:'takeover50',enabled:false,temporary:false}]
  ]
  const s=finish(p)
  const results=await Promise.all([0,5].map(slot=>verify50({...p,slot})))
  for(const [team,row] of results.entries()){
    const h=s.units.find(u=>u.slot===team*5)
    assert.equal(row.team,team)
    assert.equal(row.win,s.winner===team)
    assert.equal(row.heroId,h.code)
    assert.equal(row.kills,h.kills)
    assert.equal(row.deaths,h.deaths)
    assert.equal(row.firstBlood,team)
    assert.equal(row.botPick,false)
  }
  assert.ok(results[0].maxDeficit>0)
  results[1].kills=1000000
  assert.notEqual((await verify50({...p,slot:5})).kills,1000000)
})

test('Solo survival returns cleared waves, bosses and kills from simulation',async()=>{
  const p=fixture('solo','survival')
  p.orders=[[0,0,{type:'auto'}]]
  const s=finish(p)
  const row=await verify50(p)
  assert.equal(row.survivalCleared,s.survival.cleared)
  assert.equal(row.survivalBosses,s.survival.bosses)
  assert.equal(row.survivalKills,s.survival.kills)
  assert.ok(row.survivalCleared>0)
})

test('An Online bot battle longer than 30 minutes scores only the predicted team, never combat or mastery',async()=>{
  const p=fixture('online','botbattle')
  // With bounded lane pursuit, seed 1 (Hmkg vs Uear) ends when Dark takes Light's base.
  p.ticks=46683
  const rows=await Promise.all([0,1].map(pick=>verify50({...p,pick})))
  assert.deepEqual(rows.map(r=>r.win),[false,true])
  for(const [team,row] of rows.entries()){
    assert.equal(row.team,team)
    assert.equal(row.botPick,true)
    assert.equal(row.heroId,null)
    assert.equal(row.time,2334.15)
    for(const key of ['kills','deaths','assists','towers','farm','earned','damageDone','healingDone',
      'firstBlood','doubleKills','tripleKills','rampages','maxSummons','stopKills','maxDeficit'])assert.equal(row[key],0)
  }
})
