import {test} from 'node:test'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {WebSocket} from 'ws'
import {createServer} from '../server.mjs'
import {HEROES} from '../public/data.js'

async function arena(t) {
 const srv=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false,countdownMs:30,revealMs:50})
 const {port}=await srv.listen()
 t.after(()=>srv.close())
 return async()=>{
  const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws',{perMessageDeflate:false}), inbox=[]
  ws.on('message',d=>inbox.push(JSON.parse(d)))
  const send=(type,m={})=>ws.send(JSON.stringify({type,...m}))
  async function take(type,p=()=>true) {
   const signal=AbortSignal.timeout(20000)
   const timeout=new Error('Timeout waiting for '+type+' '+p.toString())
   while(!signal.aborted){
    const i=inbox.findIndex(m=>m.type===type&&p(m))
    if(i!==-1)return inbox.splice(0,i+1).pop()
    await once(ws,'message',{signal}).catch(()=>{
      timeout.message+='; received '+JSON.stringify(inbox.filter(m=>m.type!=='state').slice(-3))+'; readyState '+ws.readyState
      throw timeout
    })
   }
   assert.fail('Timeout '+type)
  }
  const room=async p=>(await take('room',m=>!p||p(m.room))).room
  const initial=await take('list')
  return {send,take,room,initial,ws,inbox}
 }
}

async function select(...players) {
 await Promise.all(players.map(async ([peer,hero])=>{
  if(hero){
   await peer.room(r=>r.phase==='pick')
   peer.send('pick',{hero,lock:true})
  }
  await peer.take('prepare')
  peer.send('loaded')
 }))
}

test('V35 · Server validates auto options and controls only the authenticated seat',async t=>{
 for(const mode of ['lan','online']){
  const peer=await arena(t),a=await peer()
  a.send('create',{size:1,team:0,mode})
  await a.room()
  a.send('start')
  await select([a,'Hmkg'])
  await a.take('state')
  const action=(type,fields={})=>a.send('action',{slot:5,action:{type,slot:5,...fields}})
  const hero=m=>m.state.units.find(u=>u.slot===0)
  action('retreat35',{limit:97})
  await a.take('error')
  action('retreat35',{limit:32})
  action('auto')
  await a.take('state',m=>hero(m).auto&&hero(m).limit35===32)
  action('heal35',{x:1100,y:0})
  await a.take('state',m=>hero(m).heal35==='manual'&&!hero(m).auto)
  action('stop')
  await a.take('state',m=>!hero(m).heal35&&!hero(m).auto&&hero(m).mode==='stop')
  a.ws.close()
 }
})

test('Rooms default to Legend and manual bot difficulty overrides auto-fill',async t=>{
 const peer=await arena(t),a=await peer()
 a.send('create',{size:2,team:0,mode:'lan'})
 const room=await a.room()
 assert.equal(room.level,4)
 a.send('bot',{slot:1,level:0})
 await a.room(r=>r.slots.some(p=>p.id===1&&p.bot&&p.level===0))
 a.send('start')
 await select([a,'Hmkg'])
 const {state}=await a.take('state')
 const bots=state.units.filter(u=>u.kind==='hero'&&u.bot)
 assert.deepEqual(bots.map(h=>[h.slot,h.difficulty]).sort((a,b)=>a[0]-b[0]),[[1,0],[5,4],[6,4]])
})

test('Online clients receive the same level 100 hero stats from the server',async t=>{
 const peer=await arena(t),host=await peer(),guest=await peer()
 host.send('create',{size:1,team:0,mode:'online',hero:'Hmkg',rules:'custom',settings:{level:100,gold:600,waveInterval:20,speed:1,cooldown:1}})
 const {code}=await host.room()
 guest.send('join',{code,team:1,hero:'Uear'})
 await guest.room()
 guest.send('change',{ready:true})
 await host.room(r=>r.slots.some(p=>p.id===5&&p.ready))
 host.send('start')
 await select([host,'Hmkg'],[guest,'Uear'])
 for(const client of [host,guest]){
   const {state}=await client.take('state')
   const h=state.units.find(u=>u.kind==='hero'&&u.slot===0)
   assert.deepEqual([h.code,h.level,h.str,h.agi,h.int,h.maxHp,h.maxMp,h.armor],['Hmkg',100,322,184,162,8150,2430,22.08])
   const other=state.units.find(u=>u.kind==='hero'&&u.slot===5)
   assert.deepEqual([other.code,other.level,other.maxHp,other.maxMp],['Uear',100,7350,2925])
 }
})

test('Two Classic clients agree on tome stats and resource transfers with server-owned slots',async t=>{
 const peer=await arena(t),a=await peer(),b=await peer()
 a.send('create',{size:2,team:0,mode:'lan',hero:'Hmkg',rules:'classic'})
 const {code}=await a.room()
 b.send('join',{team:0,code,hero:'Hamg'})
 await b.room()
 b.send('change',{ready:true})
 await a.room(r=>r.slots.some(p=>p.id===1&&p.ready))
 a.send('start')
 await select([a,'Hmkg'],[b,'Hamg'])
 const hero=(m,slot)=>m.state.units.find(u=>u.kind==='hero'&&u.slot===slot)
 const first=await a.take('state')
 assert.deepEqual([0,1].map(id=>hero(first,id).gold),[800,800])
 a.send('action',{action:{type:'classicShop',op:'buy',item:'tst2',slot:1}})
 b.send('action',{action:{type:'classicShop',op:'transfer',target:0,gold:80,wood:0}})
 for(const client of [a,b]){
   const packet=await client.take('state',m=>hero(m,0).tomes?.str===2&&hero(m,1).gold===720)
   assert.equal(hero(packet,0).gold,530)
   assert.equal(hero(packet,0).str,hero(first,0).str+2)
   assert.equal(hero(packet,0).maxHp,hero(first,0).maxHp+50)
   assert.equal(hero(packet,1).str,hero(first,1).str)
 }
 b.send('action',{action:{type:'classicShop',op:'buy',item:'nr19',slot:0}})
 assert.match((await b.take('error')).message,/cấm sửa/i)
 b.send('action',{action:{type:'classicShop',op:'buy',item:'hpea',slot:0}})
 assert.match((await b.take('error')).message,/Chờ/)
 b.send('action',{action:{type:'buy',item:'stwp',slot:0}})
 for(const client of [a,b]){
   const packet=await client.take('state',m=>hero(m,1).items.includes('stwp'))
   assert.equal(packet.state.units.some(u=>u.worker),false)
   assert.equal(hero(packet,0).items.length,0)
   assert.equal(packet.state.classicStock[0].stwp.left,14)
   assert.equal(hero(packet,1).gold,320)
 }
 a.send('action',{action:{type:'classicShop',op:'buy',item:'nr19'}})
 for(const client of [a,b])await client.take('state',m=>m.state.noRepair)
 a.send('action',{action:{type:'classicShop',op:'transfer',target:5,gold:120,wood:0}})
 assert.match((await a.take('error')).message,/đồng đội/i)
})

test('Two players see one confirmed rank per purchase and retain control over their own points',async t=>{
 const peer=await arena(t),a=await peer(),b=await peer()
 a.send('create',{size:1,team:0,mode:'lan',hero:'Hmkg',rules:'custom',settings:{level:6,gold:600,waveInterval:20,speed:1,cooldown:1}})
 const {code}=await a.room()
 b.send('join',{team:1,code,hero:HEROES.find(d=>d.team===1).id})
 await b.room()
 b.send('change',{ready:true})
 await a.room(r=>r.slots.some(p=>p.id===5&&p.ready))
 a.send('start')
 await select([a,'Hmkg'],[b,'Uear'])
 const hero=(m,slot=0)=>m.state.units.find(u=>u.kind==='hero'&&u.slot===slot)
 const before=await a.take('state')
 assert.equal(hero(before).points,6)
 assert.equal(hero(before,5).points,6)
 const buy=(index,expectedRank)=>a.send('action',{action:{type:'upgrade',index,expectedRank}})
 buy(1,0)
 buy(1,0)
 const duplicate=await a.take('error')
 assert.match(duplicate.message,/bậc/i)
 buy(4,0)
 for(const client of [a,b]){
   const next=await client.take('state',m=>hero(m).attributeRank===1)
   assert.equal(hero(next).points,4)
   assert.deepEqual(hero(next).skillLevels,[0,1,0,0])
   assert.equal(hero(next).str,hero(before).str+3)
   assert.equal(hero(next,5).points,6)
   assert.deepEqual(hero(next,5).skillLevels,[0,0,0,0])
 }
})

test('V15 draft, locked seats, bots, room chat and persistent team permissions',async t=>{
 const peer=await arena(t),a=await peer(),b=await peer(),c=await peer()
 a.send('create',{size:3,team:0,level:4,mode:'online',pickMode:'draft',rules:'mid'})
 const {code}=await a.room()
 b.send('join',{team:1,code,hero:HEROES.find(h=>h.team===1).id});await b.room()
 c.send('join',{team:0,code});await c.room()
 c.send('lock',{slot:2,locked:true});await c.take('error')
 a.send('lock',{slot:2,locked:true});await a.room(r=>r.lockedSeats.includes(2))
 a.send('bot',{slot:2,level:4});await a.take('error')
 const botHero=HEROES.find(h=>h.team===1&&h.id!=='Uear').id
 const ally=HEROES.find(h=>h.team===0&&!['Hmkg','Hamg'].includes(h.id)).id
 a.send('bot',{slot:6,level:4,hero:botHero});await a.take('error')
 a.send('bot',{slot:6,level:4})
 assert.ok((await a.room(r=>r.slots.some(p=>p.id===6))).slots.every(p=>p.hero===null))
 a.send('ban',{hero:botHero});await a.take('error')
 a.send('start');assert.match((await a.take('error')).message,/bằng nhau/)
 a.send('lock',{slot:7,locked:true});await a.room(r=>r.lockedSeats.length===2)
 c.send('change',{ready:true});await a.room(r=>r.slots.some(p=>p.id===1&&p.ready))
 b.send('change',{ready:true});await a.room(r=>r.slots.some(p=>p.id===5&&p.ready))
 a.send('chat',{channel:'team',text:' Ánh   Sáng ',team:1,name:'fake'});const chat=await c.take('chat')
 assert.equal(chat.team,0);assert.notEqual(chat.name,'fake');assert.equal(chat.text,'Ánh Sáng')
 a.send('chat',{text:'all'});assert.equal((await b.take('chat')).text,'all')
 a.send('start')
 assert.deepEqual((await a.room(r=>r.phase==='ban')).captains,[0,5])
 c.send('ban',{hero:botHero});await c.take('error')
 a.send('ban',{hero:ally});await a.take('error')
 a.send('ban',{hero:botHero});await a.room(r=>r.bans.length===1)
 a.send('ban',{hero:'Uear'});await a.take('error')
 b.send('ban',{hero:ally})
 const r=await a.room(r=>r.bans.length===2)
 assert.deepEqual(r.bans,[botHero,ally])
 assert.equal(r.phase,'pick')
 c.send('pick',{hero:ally,lock:true});await c.take('error')
 await select([a,'Hmkg'],[b,'Uear'],[c,'Hamg'])
 const {state}=await a.take('state')
 const heroes=state.units.filter(u=>u.kind==='hero')
 assert.ok(!heroes.some(h=>r.bans.includes(h.code)))
 assert.equal(heroes.length,4)
 assert.equal(state.size,2)
 assert.deepEqual(state.lanes,[1])
 assert.equal(heroes.find(p=>p.slot===6).difficulty,4)
 c.send('pingMap',{x:-123456,y:0});await c.take('error')
 c.send('pingMap',{x:0,y:-1000});assert.equal((await a.take('pingMap')).y,-1000)
 await b.take('state')
 b.send('ping',{at:100})
 assert.equal((await b.take('pong')).at,100)
})

test('V15 human swaps require consent and preserve host, identity, empty picks and tokens',async t=>{
 const peer=await arena(t),a=await peer(),b=await peer()
 a.send('create',{size:2,team:0,name:'A'})
 const {token}=await a.take('session')
 const {code}=await a.room()
 b.send('join',{team:1,code,name:'B'});await b.room()
 b.send('change',{slot:6});assert.equal((await b.take('session')).slot,6)
 a.send('swap',{slot:6});await b.room(r=>r.swap?.to===6)
 b.send('swapReply',{accept:false});await b.room(r=>!r.swap)
 a.send('swap',{slot:6});await b.room(r=>r.swap?.to===6)
 b.send('swapReply',{accept:true});const swapped=await a.take('session')
 assert.equal(swapped.token,token);assert.equal(swapped.slot,6)
 assert.equal((await b.take('session')).slot,0)
 const r=await a.room(r=>r.host===6)
 assert.equal(r.slots.find(p=>p.id===0).name,'B')
 assert.ok(r.slots.every(p=>!p.ready&&p.hero===null&&!p.locked))
 b.send('bot',{slot:1,level:4});await b.take('error')
 a.send('bot',{slot:1,level:4});await a.room(r=>r.slots.some(p=>p.id===1))
 a.send('swap',{slot:1});assert.equal((await a.take('session')).slot,1)
 assert.equal((await a.room()).host,1)
})

test('V15/V16 botbattle observers can watch live and resume but cannot command units',async t=>{
 const peer=await arena(t),a=await peer()
 a.send('create',{mode:'online',size:1,rules:'botbattle',level:4,password:'test'})
 const token=(await a.take('session')).token
 const r=await a.room()
 assert.equal(r.host,10)
 assert.ok(r.slots.every(p=>p.bot))
 a.send('start')
 const {state}=await a.take('state')
 assert.equal(state.rules,'botbattle')
 assert.ok(state.units.filter(u=>u.kind==='hero').every(h=>h.bot&&h.difficulty===4))
 const b=await peer()
 assert.equal(b.initial.rooms[0].playing,true)
 b.send('join',{code:r.code});await b.take('error')
 b.send('join',{code:r.code,password:'test'});assert.equal((await b.take('session')).slot,11)
 await b.take('state')
 b.send('action',{slot:0,action:{type:'auto'}});await b.take('error')
 b.send('pingMap',{x:5,y:0});await b.take('error')
 a.ws.close()
 await b.room(r=>r.host===11)
 const c=await peer()
 c.send('resume',{token});assert.equal((await c.take('session')).slot,10);await c.take('state')
 c.send('chat',{text:'hello'});assert.equal((await b.take('chat')).text,'hello')
})

test('V18 custom server settings validated and applied, random picks cannot be overridden',async t=>{
 const peer=await arena(t),a=await peer()
 for(const data of [{rules:'survival'},{rules:'custom',settings:{gold:100001}},{rules:'custom',settings:{speed:'2'}}]){
  a.send('create',{size:1,...data});await a.take('error')
 }
 const settings={gold:4000,level:10,speed:2,cooldown:.5,waveInterval:8}
 a.send('create',{size:1,rules:'custom',settings,team:0,pickMode:'random'})
 const r=await a.room()
 assert.equal(r.settings.speed,1)
 const next=HEROES.find(h=>h.team===0&&h.id!==r.slots[0].hero).id
 a.send('change',{hero:next});await a.take('error')
 a.send('start')
 await select([a])
 const {state}=await a.take('state')
 assert.deepEqual(state.settings,{...settings,speed:1})
 const h=state.units.find(p=>p.kind==='hero'&&p.slot===0)
 assert.equal(h.level,10);assert.equal(h.gold,4000)
 assert.ok((await a.take('state')).state.time>state.time)
 a.send('leave');await a.take('left')
 a.send('create',{size:5,rules:'random',team:0})
 assert.equal((await a.room()).pickMode,'random')
 a.send('start')
 await select([a])
 const ids=(await a.take('state')).state.units.filter(p=>p.kind==='hero').map(h=>h.code)
 assert.equal(new Set(ids).size,10)
})
