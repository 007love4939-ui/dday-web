import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from '../server.mjs'
import {connect} from '../qa/fixture.mjs'
test('Two human seats receive different fog views at startup, in play and on return',async t=>{
 const app=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false,countdownMs:30})
 const {port}=await app.listen()
 const url='http://127.0.0.1:'+port
 const a=await connect(url),b=await connect(url)
 let c
 t.after(async()=>{a.close();b.close();c?.close();await app.close()})
 a.send('create',{size:1,team:0,rules:'classic',mode:'online',fog:true,name:'Gió'})
 const {room}=await a.take('room')
 b.send('join',{code:room.code,mode:'online',team:1,name:'Lửa'})
 const {token}=await b.take('session')
 await b.take('room')
 b.send('change',{ready:true})
 await a.take('room',m=>m.room.slots.find(h=>h.team===1)?.ready)
 a.send('start')
 await Promise.all([a,b].map(async (player,team)=>{
   await player.take('room',m=>m.room.phase==='pick')
   player.send('pick',{hero:team?'Uear':'Hmkg',lock:true})
   const {state}=await player.take('prepare')
   assert.equal(state.viewTeam,team)
   assert.deepEqual(state.units.filter(u=>u.kind==='hero').map(u=>u.team),[team])
   player.send('loaded')
 }))
 const check=async(p,team,min=-1)=>{
   const {state:s}=await p.take('state',m=>m.state.time>min)
   assert.equal(s.viewTeam,team)
   assert.deepEqual(s.units.filter(u=>u.kind==='hero').map(u=>u.team),[team])
   assert.equal(s.roster.length,2)
   assert.ok(s.roster.every(row=>!('items' in row)&&!('charges30' in row)))
   assert.ok(s.units.filter(h=>h.kind==='hero').every(h=>Array.isArray(h.items)))
   assert.equal(s.aiTeams,undefined)
   assert.equal(s.orders[1-team],null)
   return s.time
 }
 await check(a,0)
 await check(b,1)
 await check(a,0,.1)
 b.close()
 await a.take('room',m=>m.room.slots.some(h=>h.team===1&&!h.connected))
 c=await connect(url)
 c.send('resume',{token})
 await check(c,1,.05)
})
