import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from '../server.mjs'
import {HEROES} from '../public/data.js'
import {connect} from '../qa/fixture.mjs'

for(const mode of ['lan','online'])test('44 '+mode+' accepts owner commands on both clients and rejects foreign commands',async t=>{
  const app=createServer({host:'127.0.0.1',port:0,mode,accountFile:false,discovery:false,countdownMs:25})
  const {port}=await app.listen(),clients=[]
  t.after(async()=>{for(const c of clients)c.close();await app.close()})
  async function join(team){
    const c=await connect('http://127.0.0.1:'+port)
    clients.push(c)
    await c.take('list')
    c.send(team?'join':'create',{name:'Pilot '+team,mode,team,code:clients[0].code,size:1,rules:'classic',pickMode:'free',fog:false})
    Object.assign(c,await c.take('session'))
    return c
  }
  const a=await join(0),b=await join(1)
  b.send('change',{ready:true})
  await a.take('room',m=>m.room.slots.some(s=>s.id===5&&s.ready))
  a.send('start')
  await Promise.all(clients.map(async(c,team)=>{
    await c.take('room',m=>m.room.phase==='pick')
    c.send('pick',{hero:HEROES.find(u=>u.team===team).id,lock:true})
    await c.take('prepare')
    c.send('loaded')
    await c.take('state')
  }))
  a.send('action',{action:{type:'market30',site:'nmer',item:'nfgb'}})
  const hired=m=>m.state.units.find(u=>u.mapCode==='nfgb'&&u.hired&&u.team===0)
  const u=hired(await a.take('state',hired))
  const action={type:'squad44',op:'stop',ids:[u.id],slot:0,owner:u.owner}
  b.send('action',{action})
  assert.match((await b.take('error')).message,/quân của bạn/)
  a.send('action',{action:{...action,ids:[u.id,u.id]}})
  assert.match((await a.take('error')).message,/không hợp lệ/)
  a.send('action',{action})
  await Promise.all(clients.map(c=>c.take('state',m=>hired(m)?.mode==='stop')))
  a.send('action',{action:{...action,op:'lane',lane:2}})
  await Promise.all(clients.map(c=>c.take('state',m=>hired(m)?.mode==='lane'&&hired(m).lane===2)))
})
