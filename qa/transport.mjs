import assert from 'node:assert/strict'
import { withServer, save, connect } from './fixture.mjs'
import { HEROES } from '../public/data.js'

const report = { http: {}, rounds: [] }
const teams = [0,1].map(t => HEROES.filter(x => x.team === t))
const hero = (t,i=0) => teams[t][i].id
const slot = (s, n) => s.units.find(u => u.kind === 'hero' && u.slot === n)
const roomReady = m => m.room.slots.some(s => s.id === 0 && s.ready)
async function play(mode, url, other) {
  const sessions = []
  async function open(base) { const client = await connect(base); sessions.push(client); return client }
  try {
    const a = await open(url), b = await open(other)
    const password = 'test-only-19'
    a.send('create',{name:'Host',mode,password,size:3,rules:'fast',level:1,team:1,hero:hero(1),autoFill:true})
    const host = await a.take('session')
    const {room} = await a.take('room')
    assert.equal(host.slot,5)
    assert.equal(room.host,5)
    assert.equal(room.mode,mode)
    const code = room.code
    const join = {name:'Guest',code,team:0,hero:hero(0)}
    b.send('join',{...join,password:'different'})
    assert((await b.take('error')).message)
    b.send('join',{...join,password})
    const session = await b.take('session')
    assert.equal(session.slot,0)
    assert(session.token && host.token !== session.token)
    const guest = await b.take('room')
    assert(!JSON.stringify(guest).includes(password))
    b.send('change',{team:1,hero:hero(1,1)})
    const changed = await b.take('room', m => m.slot === 6)
    assert(changed.room.slots.some(s => s.id === 6 && s.hero === hero(1,1)))
    b.send('change',{team:0,hero:hero(0),ready:false})
    await b.take('room', m => m.slot === 0 && m.room.slots.some(s => s.id===0))
    a.send('bot',{slot:6,level:3,hero:hero(1,2)})
    await b.take('room', m => m.room.slots.some(s => s.id===6 && s.bot && s.level===3))
    a.send('bot',{slot:6,level:-1})
    await b.take('room', m => !m.room.slots.some(s => s.id===6))
    a.send('start')
    assert((await a.take('error')).message)
    b.send('change',{ready:true})
    await a.take('room',roomReady)
    a.send('start')
    const [am, bm] = await Promise.all([a.take('state'), b.take('state')])
    for (const s of [am.state,bm.state]) {
      assert.equal(s.units.filter(x=>x.kind==='hero'&&x.bot).length,4)
      assert.equal(slot(s,5).code, hero(1))
      assert.equal(slot(s,0).code, hero(0))
    }
    const startX = slot(bm.state,0).x
    b.send('action',{ action:{type:'move',x:-2900,y:-1952} })
    const moved = ({state:s}) => slot(s,0).x > startX+40
    const [mx,my] = await Promise.all([a.take('state', moved),b.take('state', moved)])
    assert.equal(slot(mx.state,0).id,slot(my.state,0).id)
    b.close()
    const takeover = await a.take('state',m=>slot(m.state,0).bot)
    const c = await open(other)
    c.send('resume',{token:session.token})
    const resumed = await c.take('state',m=>!slot(m.state,0).bot)
    const peer = await a.take('state',m=>!slot(m.state,0).bot && m.state.time >= takeover.state.time)
    assert.equal(slot(resumed.state,0).id, slot(takeover.state,0).id)
    assert.equal(slot(peer.state,0).id, slot(resumed.state,0).id)
    assert(resumed.state.time >= takeover.state.time)
    report.rounds.push({ mode, hostTeam:1, size:3, clients:2, bots:4, testedLanInterface: url!==other, testedPassword:true, teamChanged:true, controlledMovement:true, botTakeoverAndResume:true })
  } finally {
    for (const client of sessions) client.close()
  }
}
await withServer(async ({url,onLan}) => {
  const assets = process.argv.includes('--rooms-only') ? [] : ['/terrain.js','/models.js','/assets/minimap.jpg']
  for (const path of ['/','/data.js','/sim.js','/world.js','/assets/sfx/ui.wav','/vendor/three.js','/assets/models/Hmkg.bin',...assets]) {
    const response = await fetch(url+path)
    assert.equal(response.status,200,path)
    if (path.endsWith('.js')) assert.match(response.headers.get('content-type'),/javascript/)
    const size = (await response.arrayBuffer()).byteLength
    assert(size > 20,path)
    report.http[path] = size
  }
  if (onLan) {
    const response = await fetch(onLan+'/',{signal:AbortSignal.timeout(5000)})
    assert.equal(response.status,200)
    assert.equal((await response.arrayBuffer()).byteLength, report.http['/'])
  }
  await play('lan', url, onLan || url)
  await play('online', url, url)
}, { lan: process.argv.includes('--lan') })
await save('transport', report)
console.log(report)
