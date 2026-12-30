import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter,once} from 'node:events'
import {mkdtemp,readFile,unlink,rmdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {createNetwork} from '../net19.mjs'
import {announcement,serviceRecord,query} from '../net19lan.mjs'
import {inviteLink,parseInvite} from '../public/net19.js'
import {qrMatrix} from '../public/net19-qr.js'

function peer(network,ip='127.0.0.1',headers={host:'localhost'}){
  const ws=new EventEmitter()
  ws.readyState=1
  const messages=[]
  ws.send=json=>{const msg=JSON.parse(json);messages.push(msg);ws.emit('message',msg)}
  network.attach(ws,{socket:{remoteAddress:ip},headers})
  async function ask(op,fields={}){
    const response=once(ws,'message',{signal:AbortSignal.timeout(10000)})
    assert.equal(network.handle(ws,{type:'net19',op,...fields}),true)
    const [m]=await response
    assert.equal(m.type,'net19')
    return m
  }
  return {ask,ws,messages}
}

test('Network profiles and friends survive restarting a dedicated server',async t=>{
  const folder=await mkdtemp(fileURLToPath(new URL('./net19-cache-',import.meta.url)))
  const accountFile=resolve(folder,'users.json')
  const start=()=>createNetwork({options:{accountFile,discovery:false}})
  let net=start()
  t.after(async()=>{net.close();await unlink(accountFile).catch(()=>{});await rmdir(folder)})
  const alice=peer(net),bob=peer(net)
  const credentials=name=>({name,password:randomBytes(14).toString('hex')})
  const ca=credentials('Player_A'),cb=credentials('BotTester')
  assert.equal((await alice.ask('register',ca)).account.name,ca.name)
  assert.equal((await bob.ask('register',{...ca,name:'player_a'})).op,'error')
  assert.equal((await bob.ask('register',cb)).account.name,cb.name)
  await alice.ask('request',{name:cb.name})
  assert.deepEqual(bob.messages.at(-1).account.pending,[ca.name])
  await bob.ask('accept',{name:ca.name.toLowerCase()})
  assert.deepEqual(alice.messages.at(-1).account.friends,[{name:cb.name,online:true}])
  alice.ws.slot={r:{mode:'lan',code:'ABCDEF',lock:true}}
  await alice.ask('invite',{name:cb.name})
  assert.deepEqual(bob.messages.at(-1),{type:'net19',op:'invitation',from:ca.name,mode:'lan',code:'ABCDEF',locked:true})
  await bob.ask('logout')
  assert.equal(alice.messages.at(-1).account.friends[0].online,false)
  const data=await readFile(accountFile,'utf8')
  assert.ok(!data.includes(ca.password)&&!data.includes(cb.password))
  assert.ok(!JSON.stringify(alice.messages).includes('hash'))
  net.close()
  net=start()
  const reconnected=peer(net)
  assert.equal((await reconnected.ask('login',credentials(ca.name))).op,'error')
  assert.deepEqual((await reconnected.ask('login',ca)).account.friends,[{name:cb.name,online:false}])
  assert.equal((await reconnected.ask('remove',{name:cb.name})).account.friends.length,0)
})
test('Profile is unavailable on plaintext LAN, TLS proxy requires explicit trust',async()=>{
  const net=createNetwork({options:{accountFile:false}})
  const lan=peer(net,'192.168.0.5',{host:'192.168.0.1'})
  assert.equal((await lan.ask('profile')).secure,false)
  assert.equal((await lan.ask('register',{name:'PlayerA',password:'abcde12345'})).op,'error')
  const headers={host:'example.invalid','x-forwarded-proto':'https','x-forwarded-for':'192.168.0.2'}
  assert.equal((await peer(net,'127.0.0.1',headers).ask('profile')).secure,false)
  net.close()
  const proxy=createNetwork({options:{accountFile:false,trustTlsProxy:true}})
  assert.equal((await peer(proxy,'127.0.0.1',headers).ask('profile')).secure,true)
  proxy.close()
})
test('PTR discovery and SRV announcements only publish the LAN peer',()=>{
  const ip='10.0.8.2'
  const adv=announcement('abcd12abcd',ip,1999)
  assert.deepEqual(serviceRecord(query,ip),{query:true})
  assert.deepEqual(serviceRecord(adv,ip),{id:'abcd12abcd',url:'http://10.0.8.2:1999',ttl:65})
  assert.equal(serviceRecord(adv,'10.0.8.3'),undefined)
  assert.equal(serviceRecord(adv,'203.0.113.3'),undefined)
  assert.equal(serviceRecord(announcement('abcd12abcd',ip,1999,0),ip).ttl,0)
})
test('Invite QR uses a same-origin URL and only includes mode and room code',()=>{
  const invite=inviteLink('ws://192.168.0.7:1999/ws?ignored=true','lan','AA1F30')
  assert.equal(invite,'http://192.168.0.7:1999/?mode=lan&room=AA1F30')
  assert.deepEqual(parseInvite(invite),{endpoint:'http://192.168.0.7:1999',mode:'lan',code:'AA1F30'})
  assert.equal(inviteLink('wss://example.invalid/ws','online','123456'),'https://example.invalid/?mode=online&room=123456')
  assert.equal(parseInvite('https://example.invalid/?mode=solo&room=ABC123'),null)
  const matrix=qrMatrix(invite)
  assert.ok(matrix.length>20&&matrix.every(row=>row.length===matrix.length))
  assert.deepEqual(matrix[0].slice(0,7),Array(7).fill(true))
})
