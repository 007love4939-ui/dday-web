import test from 'node:test'
import assert from 'node:assert/strict'
import {voiceChannel} from '../voice32.mjs'
import {createServer} from '../server.mjs'
import {connect} from '../qa/fixture.mjs'
import {setTimeout as wait} from 'node:timers/promises'

function setup(env={VOICE_STUN_URL:''}){
 const voice=voiceChannel((ws,m)=>ws.q.push(m),env)
 const r={slots:new Map(),code:'ABCD',mode:'online'}
 function seat(id){
   const ws={q:[]}
   ws.slot={r,id,ws,team:Math.floor(id/5),token:'signed-in',connected:true}
   r.slots.set(id,ws.slot)
   return ws
 }
 const start=ws=>{voice.handle(ws,{op:'join',room:r.code,slot:ws.slot.id});return ws.slot.voice32?.id}
 return {voice,r,seat,start}
}

test('Team voice is opt-in, including full teams. Reject LAN, spectators, guests and bots',()=>{
 const {r,seat,start,voice}=setup()
 const all=Array.from({length:10},(_,i)=>seat(i))
 start(all[0])
 assert.equal(all[0].q.at(-1).members.length,1)
 for(const ws of all.slice(1))start(ws)
 for(const [i,ws] of all.entries()){
   assert.equal(ws.q.at(-1).members.length,5)
   assert.ok(ws.q.at(-1).members.every(m=>Math.floor(m.slot/5)===Math.floor(i/5)))
 }
 voice.stop(r)
 for(const ws of all)assert.equal(ws.q.at(-1).op,'closed')
 const ws=all[0]
 for(const k of ['bot','observer','connected','token']){
   const prev=ws.slot[k]
   ws.slot[k]=!prev
   assert.equal(start(ws),undefined)
   ws.slot[k]=prev
 }
 r.mode='lan';assert.equal(start(ws),undefined)
 r.mode='online';r.state={winner:0};assert.equal(start(ws),undefined)
})

test('Only same-team active seats receive bounded audio descriptions with the authenticated sender',()=>{
 const {r,seat,start,voice}=setup()
 const a=seat(0),b=seat(1),c=seat(5),id=start(a),to=start(b),other=start(c)
 const offer={op:'offer',round:1,id,to,slot:1,sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n',extra:'hidden',from:'spoof'}
 for(const ws of [a,b,c])ws.q=[]
 for(const change of [{to:other,slot:5},{slot:5},{round:0},{op:'answer'},{to:'invalid'},{id:'invalid'},
    {sdp:'x'.repeat(5000)},{sdp:offer.sdp+'m=video 9 RTP\r\n'},{op:'ice',candidate:'bad'}]){
    voice.handle(a,{...offer,...change})
 }
 assert.deepEqual([a.q,b.q,c.q],[[],[],[]])
 voice.handle(a,offer)
 assert.deepEqual(b.q.pop(),{type:'voice32',op:'offer',round:1,id:to,from:id,sdp:offer.sdp})
 voice.leave(b.slot);const renewed=start(b)
 assert.notEqual(renewed,to)
 b.q=[]
 voice.handle(a,offer)
 assert.deepEqual(b.q,[])
 voice.handle(a,{...offer,to:renewed})
 assert.equal(b.q.length,1)
 voice.stop(r)
 assert.ok(!a.slot.voice32)
})

test('TURN shared key stays on the server and temporary credentials are individual',()=>{
 const {seat,start}=setup({VOICE_TURN_URLS:'turn:relay.example:3478,turns:relay.example:443?transport=tcp',VOICE_TURN_SECRET:'secret-test-voice',VOICE_STUN_URL:''})
 const a=seat(0),b=seat(1)
 start(a);start(b)
 assert.notEqual(a.q[0].ice[0].username,b.q[0].ice[0].username)
 assert.equal(a.q[0].ice[0].urls.length,2)
 assert.ok(!JSON.stringify(a.q).includes('secret-test-voice'))
})

test('Changing faction, swapping seats and disconnecting all revoke the old WebSocket voice membership',async t=>{
 const srv=createServer({port:0,host:'127.0.0.1'})
 const {port}=await srv.listen()
 const users=[]
 t.after(async()=>{for(const u of users)u.close();await srv.close()})
 const voice=(peer,op,props={})=>peer.send('voice32',{op,...props})
 const members=(peer,n)=>peer.take('voice32',v=>v.op==='members'&&v.members.length===n,2500)
 let code
 async function join(team){
   const u=await connect('http://127.0.0.1:'+port);users.push(u)
   if(!code)u.send('create',{team,name:'An',size:5,mode:'online',rules:'classic'})
   else u.send('join',{team,name:'Minh',mode:'online',code})
   const m=await u.take('session')
   code=m.code
   voice(u,'join',{slot:m.slot,room:code})
   u.vid=(await u.take('voice32',v=>v.op==='ready',2500)).id
   return u
 }
 const a=await join(0),b=await join(0),c=await join(1)
 await members(a,2)
 const snapshot=await a.take('room',m=>m.room.slots.length===3)
 assert.ok(!JSON.stringify(snapshot).includes(a.vid))
 a.clear();b.clear();c.clear()
 b.send('change',{team:1})
 await b.take('voice32',m=>m.op==='closed')
 await members(a,1)
 voice(b,'join',{slot:6,room:code})
 await members(c,2)
 b.send('swap',{slot:0})
 await a.take('room',m=>!!m.room.swap)
 a.send('swapReply',{accept:true})
 await a.take('voice32',m=>m.op==='closed')
 await members(c,1)
 voice(a,'join',{slot:6,room:code})
 await members(c,2)
 a.close()
 await members(c,1)
 await wait(25)
})
