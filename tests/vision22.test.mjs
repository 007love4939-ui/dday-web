import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,command} from '../public/sim.js'
import {botView,seenBy,teamView,lineOfSight} from '../public/vision22.js'
const slots=[0,5].map(id=>({id,team:id/5,bot:false}))
const start=(fog=true,rules='classic')=>createGame({rules,size:1,fog,seed:189,slots})
test('Shared sight filters hidden enemies, messages, movement plans and direct targeting',()=>{
 const s=start(),[a,b]=s.units.filter(u=>u.kind==='hero')
 s.events=[{id:1,kind:'msg',team:b.team,x:b.x,y:b.y,text:'hidden'}, {id:2,kind:'announce',team:b.team,x:b.x,y:b.y,text:'global'}]
 const red=teamView(s,1),blue=teamView(s,0)
 assert(!seenBy(s,0,b))
 assert(!blue.units.some(u=>u.id===b.id))
 assert(!red.units.some(u=>u.id===a.id))
 assert.equal(blue.roster.length,2)
 assert(!('x' in blue.roster[1]))
 assert.deepEqual(blue.events.map(e=>e.text),['global'])
 assert.equal(blue.events[0].x,0)
 assert(!botView(s,0).units.some(u=>u.id===b.id))
 assert.ok(command(s,a.slot,{type:'attack',target:b.id}))
 assert.ok(command(s,a.slot,{type:'cast',target:b.id,index:0}))
 const scout={id:5000,team:a.team,kind:'creep',hp:10,x:b.x+75,y:b.y}
 s.units.push(scout)
 b.goal={x:1,y:2}
 assert(seenBy(s,0,b))
 assert(!('goal' in teamView(s,0).units.find(u=>u.id===b.id)))
 assert.equal(command(s,a.slot,{type:'attack',target:b.id}),undefined)
 scout.hp=0
 step(s,.25)
 assert.notEqual(a.target,b.id)
 b.x=a.x+100;b.y=a.y;b.cloakUntil=5
 // The spawn is inside Uther's gem radius. Walk both heroes into the lane
 // to isolate normal close-up sight from detection.
 assert.ok(seenBy(s,0,b))
 assert.ok(teamView(s,0).units.some(u=>u.id===b.id))
 a.x=-4400;b.x=a.x+100
 assert.ok(lineOfSight(a,b))
 assert(!seenBy(s,0,b))
 assert(!botView(s,0).units.some(u=>u.id===b.id))
 assert.ok(command(s,a.slot,{type:'attack',target:b.id}))
 s.winner=1
 assert.equal(teamView(s,0),s)
})
test('Terrain occludes ground units. Flight, nearby vision and full-view modes work',()=>{
 const a={x:-708-750,y:-4981,kind:'hero'},b={x:-708,y:-4981}
 assert(!lineOfSight(a,b))
 assert(lineOfSight({...a,flying:true},b))
 assert(lineOfSight({...a,x:b.x+40},b))
 assert(!lineOfSight({...a,x:b.x+1550,flying:true},b))
 for(const s of [start(false),start(true,'botbattle'),start(true,'training')]){
   assert(!s.fog)
   assert.equal(teamView(s,0),s)
 }
})
test('Bot commands and fog are deterministic after restoring a saved match',()=>{
 const s=start()
 for(const h of s.units.filter(u=>u.kind==='hero'))h.bot=true
 step(s,15)
 const copy=JSON.parse(JSON.stringify(s))
 step(s,20);step(copy,20)
 assert.deepEqual(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(copy)))
})
