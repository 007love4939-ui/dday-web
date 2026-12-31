import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {createServer} from '../server.mjs'
import {HEROES} from '../public/data.js'
import {connect} from '../qa/fixture.mjs'

async function fixture(t,options={}) {
  const app=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false,...options})
  const {port}=await app.listen()
  const clients=[]
  t.after(async()=>{
    for (const peer of clients) peer.close()
    await app.close()
  })
  return async function peer(fields) {
    const client=await connect('http://127.0.0.1:'+port)
    clients.push(client)
    await client.take('list')
    client.room=async (phase,condition=()=>true)=>
      (await client.take('room',m=>m.room.phase===phase && condition(m.room))).room
    if (fields) {
      client.send(fields.token?'resume':fields.code?'join':'create',fields)
      Object.assign(client,await client.take('session'))
    }
    return client
  }
}
const seat=(r,id)=>r.slots.find(s=>s.id===id)
const unit=(state,id)=>state.units.find(h=>h.kind==='hero'&&h.slot===id)

test('V30 classic store checks team, stock, costs and synchronizes purchases in a two-player room', async t=>{
  const peer=await fixture(t,{mode:'online',countdownMs:20,loadingMs:6000})
  const host=await peer({name:'Shop A',mode:'online',rules:'classic',size:1,team:0,pickMode:'free'})
  const away=await peer({code:host.code,name:'Shop B',team:1,mode:'online'})
  await host.room('lobby',r=>r.slots.some(p=>p.id===5))
  away.send('change',{ready:true})
  await host.room('lobby',r=>seat(r,5)?.ready)
  host.send('start')
  await host.room('pick')
  await away.room('pick')
  for(const [team,c] of [host,away].entries()){
    const hero=HEROES.find(u=>u.team===team).id
    c.send('pick',{hero,lock:true})
  }
  await Promise.all([host,away].map(async c=>{
    await c.take('prepare')
    c.send('loaded')
  }))
  const first=await host.take('state')
  const me=unit(first.state,0)
  const shops=await import('../public/trade30.js')
  const shop=shops.shops30(first.state).find(v=>v.team===0&&shops.offers30(first.state,me,v).some(a=>!a.error&&a.gold>0&&!a.wood&&a.count>0))
  const good=shops.offers30(first.state,me,shop).find(a=>!a.error&&a.gold>0&&!a.wood&&a.count>0)
  assert.ok(good)
  for(const action of [
    {type:'market30',site:'ngme1',item:good.id},
    {type:'market30',site:shop.id,item:'u00I'},
    {type:'market30',site:'../foo',item:good.id}
  ]){
    host.send('action',{action})
    assert.ok((await host.take('error')).message)
  }
  host.send('action',{action:{type:'market30',site:shop.id,item:good.id,gold:0,team:1}})
  const ok=m=>shops.offers30(m.state,me,shop).find(a=>a.id===good.id)?.count===good.count-1
  const res=await Promise.all([host,away].map(c=>c.take('state',ok)))
  const later=unit(res[0].state,0)
  assert.ok(Math.abs(me.gold-good.gold-later.gold)<5,'wrong debit')
  assert.equal(later.wood,me.wood)
  assert.ok(unit(res[1].state,5).gold>=me.gold)
  host.send('leave')
  await away.take('state',m=>m.state.classicStock?.[0]?.withdrawal?.gold>0)
})
