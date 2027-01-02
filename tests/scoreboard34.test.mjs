import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,migrateGame,step} from '../public/sim.js'
import {teamView} from '../public/vision22.js'
import {sightHistory,boardRows,describeGear} from '../public/scoreboard34.js'
import {recorder,player} from '../public/replay24.js'

const slots=[{id:0,team:0,hero:'Hmkg'},{id:1,team:0,name:'Gió'},{id:5,team:1,hero:'Uear',name:'<Bóng>'}]
const game=(speed=1)=>createGame({seed:83,size:2,rules:'custom',fog:true,settings:{speed},slots})
test('V34 · A teammate is current, an enemy updates only in team vision and never leaks a hidden purchase',()=>{
 const s=game()
 const history=sightHistory()
 const hero=slot=>s.units.find(h=>h.kind==='hero'&&h.slot===slot)
 const me=hero(0),ally=hero(1),enemy=hero(5)
 ally.items=['I02A']
 enemy.items=['I000','wswd']
 enemy.charges30=[0,3]
 const view=slot=>{
   const v=teamView(s,0)
   history.observe(v)
   return boardRows(v,history).find(e=>e.row.slot===slot)
 }
 assert.deepEqual(view(1).items,['I02A'])
 assert.equal(view(5).items,undefined)
 assert.equal(describeGear(view(5),0,'classic'),'')
 Object.assign(enemy,{x:me.x+10,y:me.y})
 s.time=74
 assert.deepEqual(view(5).items,['I000','wswd'])
 enemy.cloakUntil=90
 // The fountain guard can see the cloaked buyer at spawn. Walk both
 // heroes outside detection before the enemy changes their inventory.
 assert.deepEqual(view(5).items,['I000','wswd'])
 me.x=-4400
 enemy.x=me.x+10
 assert.equal(view(5).h,undefined)
 enemy.items[0]='I02A'
 enemy.charges30[1]=1
 ally.items[0]='hlst'
 s.time=75
 const hidden=view(5)
 assert.equal(hidden.h,undefined)
 assert.deepEqual(hidden.items,['I000','wswd'])
 assert.equal(hidden.charges[1],3)
 assert.equal(hidden.lastSeen,74)
 assert.deepEqual(view(1).items,['hlst'])
 const detail=describeGear(hidden,0,'classic')
 assert.match(detail,/01:14/)
 assert.match(detail,/100% tốc đánh/)
 assert.match(detail,/&lt;Bóng&gt;/)
 assert.doesNotMatch(detail,/The One Ring/)
 s.time=91
 assert.equal(view(5).lastSeen,undefined)
 assert.deepEqual(view(5).items,['I02A','wswd'])
 assert.equal(view(5).charges[1],1)
 assert.match(describeGear(view(5),0,'classic'),/40 STR/)
 assert.match(describeGear(view(5),1,'classic'),/trinh sát/)
 enemy.cloakUntil=120
 history.clear()
 assert.equal(view(5).items,undefined)
 s.fog=false
 assert.deepEqual(view(5).items,['I02A','wswd'])
})
test('V34 · New games, legacy saves and stale multipliers all advance at real-time speed',()=>{
 for(const speed of [.5,1.5,2,999]){
   const s=game(speed)
   assert.equal(s.settings.speed,1)
   s.settings.speed=speed
   step(s,.25)
   assert.equal(s.time,.25)
   migrateGame(s)
   assert.equal(s.settings.speed,1)
   step(s,1)
   assert.ok(Math.abs(s.time-1.25)<1e-7)
 }
})
test('V34 · Recordings keep the original timestamps, including 1x play after resuming an old match',()=>{
 const s=game()
 s.settings.speed=2
 const old=recorder(s,0)
 for(let i=0;i<10;i++){step(s,.1);old.tick()}
 const legacy=player(old.capture())
 assert.equal(legacy.tickDuration,.1)
 assert.equal(legacy.timeAt(10),1)
 assert.ok(Math.abs(legacy.seek(10).time-1)<1e-7)
 migrateGame(s)
 const resumed=recorder(s,0,old.data)
 for(let i=0;i<10;i++){step(s,.05);resumed.tick()}
 const replay=player(resumed.capture())
 assert.equal(replay.timeAt(20),1.5)
 replay.seek(10)
 assert.equal(replay.tickDuration,.05)
 assert.ok(Math.abs(replay.seek(20).time-s.time)<1e-7)
 assert.ok(Math.abs(replay.seek(6).time-.6)<1e-7)
})
