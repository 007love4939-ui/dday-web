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
const browser=await chromium()
const errors=[]
async function page(){
 const p=await browser.newPage({viewport:{width:1360,height:768}})
 errors.push(await watch(p))
 p.on('pageerror',e=>console.log('page error',e.message))
 await p.goto(url)
 await p.click('#openFame50')
 await p.waitForSelector('.f50-position')
 await p.click('#close')
 return p
}
try{
 const p=await page()
 await p.evaluate(async()=>{
  const {rankClient50}=await import('./rankClient50.js')
  const client=window.qaRank=rankClient50({toast(){},name:()=>'Kiểm thử'})
  const profile=await client.api.profile()
  const test=[{rules:'training'},{rules:'custom'},{rules:'replay'},{rules:'test'},...['training','cheat','testMode','test','freeCast','testing','debug','sandbox','practice','dummy','playback','watchClassic40','replay','spectator'].map(k=>({rules:'classic',[k]:true}))]
  for(const config of test){
   client.solo(config,0,0)
   if(client.snapshot())throw Error('Unexpected ticket '+JSON.stringify(config))
   client.network({type:'start50',match:'unrated-test',proof:{config,slot:0,ticks:0,orders:[]}})
   if(client.snapshot())throw Error('Unexpected network ticket '+JSON.stringify(config))
  }
  if(JSON.stringify(profile)!==JSON.stringify(await client.api.profile()))throw Error('Profile changed')
 })
 console.log('Unrated games and flags skipped, profile unchanged')
 const config={mode:'solo',size:1,rules:'fast',seed:9,fog:false,slots:[{id:0,team:0,hero:'Hmkg',level:4,bot:false,name:'An'},{id:5,team:1,hero:'Uear',level:4,bot:true,name:'Bot'}]}
 const ticket=p.waitForResponse(r=>r.url().endsWith('/rank50/start'))
 await p.evaluate(config=>window.qaRank.solo(config,0,0),config)
 assert.equal((await ticket).status(),200)
 const s=createGame(config)
 assert.equal(command(s,0,{type:'auto'}),undefined)
 let ticks=0
 while(s.winner==null&&ticks<216000){step(s,.05);ticks++}
 assert.notEqual(s.winner,null)
 current+=ticks*50
 const response=p.waitForResponse(r=>r.url().endsWith('/rank50/finish'),{timeout:130000})
 await p.evaluate(({ticks,winner})=>{
  const c=window.qaRank
  c.order({type:'auto'},0)
  for(let i=0;i<ticks;i++)c.tick()
  document.querySelector('#modal').innerHTML='<div id="sc-results"><div class="sc-recap"></div></div>'
  c.result({rules:'fast',winner},false)
 },{ticks,winner:s.winner})
 const result=await (await response).json()
 assert.equal(result.games,1,JSON.stringify(result))
 assert.equal(result.win,s.winner===0)
 await p.waitForFunction(()=>document.querySelector('#rankReceipt50')?.textContent.includes('XP'))
 console.log('Solo receipt',await p.textContent('#rankReceipt50'))
 await p.evaluate(async()=>{await window.qaRank.api.equip({title:'games',frame:'default'})})
 await p.reload()
 await p.click('#openFame50')
 await p.waitForSelector('.f50-position')
 await p.click('[data-f50="account"]')
 await p.fill('#r50name','AnhMinh')
 await p.fill('#r50pass','Test_round_50_123')
 await p.click('[data-rankop="register"]')
 await p.waitForSelector('.f50-position')
 assert.match(await p.innerText('#f50-status'),/AnhMinh/)
 assert.match(await p.innerText('.f50-mine'),/1\/10/)
 await p.click('#close')
 const ally=await page()
 const rival=await page()
 for(const q of [p,ally,rival]){
  await q.click('#online')
  await q.waitForSelector('#status.connected')
 }
 await p.click('[data-size="2"]')
 await p.click('[data-team="0"]')
 await p.click('#create')
 await p.waitForSelector('#home.lobby .tag50')
 const code=await p.evaluate(()=>JSON.parse(localStorage.getItem('dday24:session')).code)
 for(const [q,team] of [[ally,0],[rival,1]]){
  await q.click('[data-team="'+team+'"]')
  await q.fill('#code',code)
  await q.click('#join')
  await q.waitForSelector('#home.lobby')
  assert.match(await q.innerText('#home.lobby'),/Cựu binh/)
  await q.click('#ready')
 }
 await p.click('#start')
 await p.waitForSelector('[data-p29-hero="Hmkg"]')
 await p.click('[data-p29-hero="Hmkg"]')
 await ally.waitForSelector('[data-seat29="0"] .tag50')
 await ally.waitForSelector('[data-seat29="0"] .p29-avatar[data-fame]')
 assert.match(await ally.innerText('[data-seat29="0"]'),/Cựu binh/)
 assert.equal(await rival.locator('[data-seat29="0"] .p29-avatar[data-fame]').count(),0)
 await shot(ally,'team50-real')
 console.log('Registration retained guest progress, three clients saw appropriate badge visibility during pick')
 for(const q of [p,ally,rival])await q.close()
 assert.deepEqual(errors.flat(),[])
}finally{
 await browser.close()
 await app.close()
}
