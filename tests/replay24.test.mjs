import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,command} from '../public/sim.js'
import {recorder,player} from '../public/replay24.js'
const json=s=>JSON.parse(JSON.stringify(s))
test('Replay restores orders in the same tick, rewinds and resumes saved records without changing live game',()=>{
 const slots=[{team:0,id:0,name:'Việt'},{team:1,id:5,bot:true}]
 let s=createGame({rules:'classic',size:1,fog:true,seed:103,slots})
 let rec=recorder(s,0)
 const issue=a=>{assert.equal(command(s,0,a),undefined);rec.accepted(a)}
 issue({type:'upgrade',index:0})
 issue({type:'auto'})
 const advance=n=>{while(n--){step(s,.05);rec.tick()}}
 advance(900)
 issue({type:'order',order:'push'})
 const middle=json(s)
 const saved=json(rec.data)
 s=json(s)
 rec=recorder(s,0,saved)
 advance(905)
 issue({type:'order',order:'back'})
 advance(27)
 const end=json(s)
 const replay=player(json(rec.capture()))
 assert.deepEqual(json(replay.seek(1832)),end)
 assert(replay.done)
 assert.deepEqual(json(replay.seek(900)),middle)
 assert.deepEqual(json(replay.seek(8000)),end)
 replay.seek(0)
 assert.deepEqual(json(s),end)
 assert.equal(rec.data.id,saved.id)
})
