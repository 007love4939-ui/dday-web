import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {createServer} from '../server.mjs'
import {onlineRows} from '../public/net19.js'
import {watchTransport,retryDelay} from '../public/transport23.js'

async function arena(t,options={}){
  const app=createServer({port:0,host:'127.0.0.1',accountFile:false,discovery:false,...options})
  const {port}=await app.listen()
  t.after(()=>app.close())
  async function peer(autoPong=true){
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws',{autoPong,perMessageDeflate:false})
    const inbox=[]
    ws.on('message',data=>inbox.push(JSON.parse(data)))
    const take=async(type,ok=()=>true)=>{
      const signal=AbortSignal.timeout(8000)
      for(;;){
        const i=inbox.findIndex(m=>m.type===type&&ok(m))
        if(i>=0)return inbox.splice(i,1)[0]
        await once(ws,'message',{signal})
      }
    }
    await take('list')
    return {ws,take,inbox,send:(type,fields={})=>ws.send(JSON.stringify({type,...fields}))}
  }
  return {app,peer}
}

test('Online directory uses actual remaining human seats, reserved seats and spectator capacity',async t=>{
  const {peer}=await arena(t)
  const a=await peer(),viewer=await peer()
  a.send('create',{mode:'online',size:2,team:0})
  const {room}=await a.take('room')
  a.send('lock',{slot:1,locked:true})
  a.send('bot',{slot:6,level:4})
  const {rooms}=await viewer.take('list',m=>m.rooms[0]?.capacity===2)
  const [row]=onlineRows(rooms)
  assert.equal(row.onlyTeam,1)
  assert.equal(row.action,'Tham gia')
  viewer.send('join',{mode:'online',code:room.code})
  assert.equal((await viewer.take('session')).slot,5)
  const other=await peer()
  viewer.ws.terminate()
  await a.take('room',m=>m.room.slots.some(p=>p.id===5&&!p.connected))
  other.send('list')
  assert.equal(onlineRows((await other.take('list',m=>m.rooms[0]?.players===2)).rooms)[0].action,'Đã đầy')
  const observer=onlineRows([{...row,capacity:16,rules:'botbattle',playing:true}])[0]
  assert.equal(observer.action,'Xem trận')
  assert.equal(observer.onlyTeam,null)
})

test('Slow spectator drops obsolete snapshots without slowing the host and receives a fresh resume frame',async t=>{
  const {app,peer}=await arena(t)
  const a=await peer(),b=await peer()
  a.send('create',{mode:'lan',size:1,rules:'botbattle'})
  const {room}=await a.take('room')
  b.send('join',{code:room.code})
  const guest=await b.take('session')
  await b.take('room')
  a.send('start')
  const before=await b.take('state')
  assert.equal(before.tick,0)
  const slow=[...app.wsServer.clients].find(ws=>ws.slot?.id===guest.slot)
  // Simulate a busy outbound buffer without relying on platform TCP sizing.
  Object.defineProperty(slow,'bufferedAmount',{configurable:true,value:180000})
  const stalled=await a.take('state',m=>m.tick>=before.tick+6)
  assert(!b.inbox.some(m=>m.type==='state'&&m.tick===stalled.tick))
  delete slow.bufferedAmount
  const current=await b.take('state',m=>m.tick>stalled.tick)
  b.ws.terminate()
  await a.take('room',m=>m.room.observers.some(p=>p.id===guest.slot&&!p.connected))
  const c=await peer()
  c.send('resume',{token:guest.token})
  assert.equal((await c.take('session')).slot,guest.slot)
  assert((await c.take('state')).tick>=current.tick)
})

test('Dead socket heartbeat hands control to a temporary bot until the owner resumes',async t=>{
  const {peer}=await arena(t,{heartbeatMs:100,staleMs:1200,countdownMs:30})
  const host=await peer(),guest=await peer(false)
  host.send('create',{mode:'online',size:1,team:0})
  const {room}=await host.take('room')
  guest.send('join',{mode:'online',code:room.code,team:1})
  const {token,slot}=await guest.take('session')
  guest.send('change',{ready:true})
  await host.take('room',m=>m.room.slots.some(p=>p.id===slot&&p.ready))
  host.send('start')
  await Promise.all([host,guest].map(async (player,team)=>{
    await player.take('room',m=>m.room.phase==='pick')
    player.send('pick',{hero:team?'Uear':'Hmkg',lock:true})
    await player.take('prepare')
    player.send('loaded')
  }))
  const hero=m=>m.state.units.find(u=>u.kind==='hero'&&u.slot===slot)
  const taken=await host.take('state',m=>hero(m)?.temporaryBot)
  assert(hero(taken).bot)
  const back=await peer()
  back.send('resume',{token})
  const packet=await back.take('state')
  assert(packet.tick>=taken.tick)
  assert.equal(hero(packet).bot,false)
  assert.equal(hero(packet).temporaryBot,false)
})

test('Browser heartbeat respects background tabs, probes wake and invokes recovery only once',async t=>{
  const timers=[0,1,2,3,4,5,42].map(n=>retryDelay(n,()=>.5))
  assert.deepEqual(timers,[700,1400,2800,5500,5500,5500,5500])
  let now=0,dropped=0
  const page=new EventTarget(),events=new EventTarget(),ws=new EventTarget(),sent=[]
  page.hidden=true
  Object.assign(ws,{readyState:1,bufferedAmount:0,send:s=>sent.push(JSON.parse(s)),
    onclose:()=>dropped++,close:code=>{assert.equal(code,4000);ws.readyState=2}})
  const stop=watchTransport(ws,{page,events,periodMs:10,timeoutMs:60,clock:()=>now})
  t.after(stop)
  now=100
  await wait(30)
  assert.equal(dropped,0)
  page.hidden=false
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(sent[0].type,'ping')
  ws.dispatchEvent(new Event('message'))
  now=120
  await wait(30)
  assert.equal(dropped,0)
  now=190
  await wait(50)
  assert.equal(dropped,1)
  assert.equal(ws.onclose,null)
  assert.equal(ws.onmessage,null)
})
