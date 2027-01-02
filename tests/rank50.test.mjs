import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import WebSocket from 'ws'
import {createServer} from '../server.mjs'
import {createGame,step,command} from '../public/sim.js'

const proofFor=(seed=123,mode='solo',rules='fast')=>({
 config:{mode,size:1,rules,seed,fog:false,slots:[{id:0,team:0,hero:'Hmkg',level:4,bot:rules==='botbattle',name:'An'},{id:5,team:1,hero:'Uear',level:4,bot:true,name:'Bot'}]},
 slot:rules==='botbattle'?-1:0,pick:rules==='botbattle'?0:null,ticks:0,orders:[]
})
function play(proof){
 const state=createGame(proof.config)
 if(proof.slot===0){
  assert.equal(command(state,0,{type:'auto'}),undefined)
  proof.orders.push([0,0,{type:'auto'}])
 }
 while(state.winner==null&&proof.ticks<216000){step(state,.05);proof.ticks++}
 assert.notEqual(state.winner,null)
 return state.winner
}
test('V50 actual API verifies solo, LAN, Online and Bot, survives a restart and blocks practice', {timeout:300000},async t=>{
 let now=Date.parse('2026-12-20T01:30:00Z'),app,url
 const dir=mkdtempSync(join(tmpdir(),'dday50-'))
 async function boot(){
  app=createServer({host:'127.0.0.1',accountFile:join(dir,'users.json'),rankFile:join(dir,'db.sqlite'),rankClock:()=>now,rankURL:'',discovery:false})
  url='http://127.0.0.1:'+(await app.listen(0,'127.0.0.1')).port
 }
 await boot()
 t.after(async()=>{await app.close()})
 let token=''
 async function post(path,data={},code=200,key=token){
  const res=await fetch(url+'/rank50/'+path,{method:'POST',headers:{Connection:'close','Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(data)})
  const v=await res.json()
  assert.equal(res.status,code,path+' '+JSON.stringify(v).slice(0,220))
  return v
 }
 await post('profile',{},401)
 token=(await post('guest',{name:'Kiem thu'})).key
 const initial=await post('profile')
 assert.equal(initial.achievements.length,40)
 const other=(await post('guest',{name:'Khach'})).key
 for(const rules of ['training','custom','test','watchClassic40','replay']){
  await post('start',{proof:proofFor(11,'solo',rules),match:'abc12345'},422)
 }
 for(const flag of ['freeCast','cheat','test','testMode','watchClassic40','training','replay','dummy']){
  const p=proofFor();p.config[flag]=true
  await post('start',{proof:p,match:'abc12345'},422)
 }
 assert.deepEqual(await post('profile'),initial)
 for(const [i,mode,rules] of [[1,'solo','fast'],[2,'lan','fast'],[3,'online','fast'],[4,'solo','botbattle']]){
  const proof=proofFor(i,mode,rules),match='match000'+i
  const {ticket}=await post('start',{proof,match})
  assert.equal((await post('start',{proof,match})).ticket,ticket)
  if(i===4)await post('start',{proof:{...proof,pick:1},match},409)
  const winner=play(proof)
  await post('finish',{ticket,proof},404,other)
  await post('finish',{ticket,proof,winner:1},422)
  await post('finish',{ticket,proof:{...proof,ticks:1,orders:[[0,0,{type:'training',option:'reset'}]]}},422)
  now+=proof.ticks*50
  const r=await post('finish',{ticket,proof})
  assert.equal(r.win,winner===0)
  assert.equal(r.games,i)
  assert.equal(r.xp,i===4?0:winner===0?100:50)
  assert.equal((await post('finish',{ticket,proof})).duplicate,true)
  const profile=await post('profile')
  assert.equal(profile.games,i)
  assert.equal(profile.byHero.Hmkg.games,Math.min(i,3))
  assert.equal((await post('board',{kind:'rank'})).mine.games,i)
 }
 const ws=new WebSocket(url.replace('http','ws')+'/ws')
 await once(ws,'open')
 const creds={name:'Test50',password:'Testing_123456'}
 ws.send(JSON.stringify({type:'net19',op:'register',...creds,rank50:true,guest50:token}))
 const profile=JSON.parse((await once(ws,'message'))[0])
 assert.ok(profile.rankKey,profile.message)
 await post('profile',{},401)
 token=profile.rankKey
 assert.equal((await post('profile')).name,'Test50')
 ws.close()
 await app.close();await boot()
 assert.equal((await post('profile')).games,4)
 await post('equip',{title:'nope',frame:'default'},422)
 await post('equip',{title:'default',frame:'default'})
 now+=60*86400000
 await post('profile',{},401)
 const returning=new WebSocket(url.replace('http','ws')+'/ws')
 await once(returning,'open')
 returning.send(JSON.stringify({type:'net19',op:'login',...creds,rank50:true}))
 const login=JSON.parse((await once(returning,'message'))[0])
 assert.ok(login.rankKey,login.message)
 token=login.rankKey
 returning.close()
 const p=await post('profile')
 assert.equal(p.games,0);assert.equal(p.archive[0].games,4)
 assert.equal(p.byHero.Hmkg.games,3)
 await post('logout')
 await post('profile',{},401)
})
