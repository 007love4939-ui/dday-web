import {chromium,watch,shot} from './fixture.mjs'
import {createServer} from '../server.mjs'
import {createGame,step,command} from '../public/sim.js'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=mkdtempSync(join(tmpdir(),'round50-'))
let current=Date.now()
const host='127.0.0.1'
const app=createServer({host,discovery:false,accountFile:join(dir,'users.json'),rankFile:':memory:',rankURL:'',rankClock:()=>current})
const url='http://'+host+':'+(await app.listen(0,host)).port

const lan=createServer({host,discovery:false,accountFile:false,rankFile:':memory:',rankURL:url})
const onLan='http://'+host+':'+(await lan.listen(0,host)).port
const browser=await chromium()
try{
 const p=await browser.newPage()
 const errors=await watch(p)
 const requests=[]
 p.on('request',r=>{if(r.url().includes('/rank50/'))requests.push(r.url())})
 await p.goto(onLan)
 const before=await p.evaluate(async()=>{
  const {rankClient50}=await import('./rankClient50.js')
  const c=window.qaRank=rankClient50({toast(){},name:()=>'LanTest'})
  return c.api.profile()
 })
 assert.equal(before.games,0)
 assert.equal(before.server,new URL(url).host)
 const config={mode:'lan',size:1,rules:'fast',seed:9,fog:false,slots:[{id:0,team:0,hero:'Hmkg',level:4,bot:false,name:'An'},{id:5,team:1,hero:'Uear',level:4,bot:true,name:'Bot'}]}

 const proof={config,slot:0,pick:null,ticks:0,orders:[]}
 const match='lanServer50-0001'
 const ticket=p.waitForResponse(r=>r.url().endsWith('/rank50/start')&&r.request().method()==='POST')
 await p.evaluate(({proof,match})=>{window.qaRank.network({type:'start50',proof,match})},{proof,match})
 const received=await ticket
 assert.equal(received.status(),200,await received.text())
 const s=createGame(config)
 assert.equal(command(s,0,{type:'auto'}),undefined)
 let ticks=0
 while(s.winner==null&&ticks<216000){step(s,.05);ticks++}
 assert.notEqual(s.winner,null)
 current+=ticks*50

 const response=p.waitForResponse(r=>r.url().endsWith('/rank50/finish')&&r.request().method()==='POST',{timeout:130000})
 await p.evaluate(({ticks,match})=>{window.qaRank.network({type:'finish50',match,ticks,orders:[[0,0,{type:'auto'}]]})},{ticks,match})
 const receipt=await (await response).json()
 assert.equal(receipt.games,1,JSON.stringify(receipt))
 assert.equal(receipt.win,s.winner===0)
 const result=await p.evaluate(async()=>window.qaRank.api.profile())
 assert.equal(result.games,1)
 assert.equal(result.byHero.Hmkg.xp,receipt.xp)
 assert.equal(result.points,receipt.points)
 assert(requests.includes(onLan+'/rank50/config'))
 assert(requests.filter(x=>!x.endsWith('/config')).every(x=>x.startsWith(url+'/rank50/')))
 console.log('Browser LAN origin to separate rank service OK',JSON.stringify({games:result.games,points:result.points,xp:receipt.xp}))
 const second=await p.evaluate(async()=>{
  const first=await window.qaRank.api.profile()
  const {honorEffects50}=await import('./flair50.js')
  const fx=honorEffects50(),hud=document.getElementById('hud')
  hud.innerHTML='<div id="portrait"></div>'
  const badge={xp:500,grade:1,title:'Cựu binh',frame:'default'}
  const values=[]
  for(const h of [{hp:1,kills:0},{hp:1,kills:1},{hp:0,kills:1},{hp:1,kills:1}]){
   fx.update(h,badge,true)
   values.push(document.querySelector('#fx50')?.firstChild?.textContent)
  }
  fx.reset()
  return {values,cleared:!document.querySelector('#fx50'),same:JSON.stringify(first)===JSON.stringify(await window.qaRank.api.profile())}
 })
 assert.deepEqual(second,{values:['Xuất trận','Hạ gục','Hạ gục','Hồi sinh'],cleared:true,same:true})
 console.log('Entry, kill, revival, and cleanup effects OK')
 const local=await fetch(onLan+'/rank50/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>r.json())
 const home=await fetch(onLan+'/rank50/profile',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+local.key},body:'{}'}).then(r=>r.json())
 assert.equal(home.games,0)
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 await lan.close()
 await app.close()
}
