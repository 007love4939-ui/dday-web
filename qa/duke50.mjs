import {chromium,watch} from './fixture.mjs'
import {createServer} from '../server.mjs'
import {createGame,step} from '../public/sim.js'
import assert from 'node:assert/strict'

// Verify the real client at close zoom with the protected barracks just below the viewport.
const host='127.0.0.1'
const local=createServer({host,discovery:false,accountFile:false,rankFile:':memory:',rankURL:''})
const url='http://'+host+':'+(await local.listen(0,host)).port
const browser=await chromium()
try{
 const page=await browser.newPage({viewport:{width:1280,height:576},hasTouch:true,deviceScaleFactor:1})
 const issues=await watch(page)
 page.on('pageerror',e=>console.log('UNCAUGHT',e.stack))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,195))})
 const slots=[{team:0,id:0,hero:'H002',name:'Duke Nukem',level:4,bot:false},{team:1,id:5,hero:'Uear',name:'Bot',level:4,bot:true}]
 const state=createGame({rules:'classic',size:1,seed:2113,fog:false,slots})
 for(let i=0;i<4480;i++)step(state,.05)
 const hero=state.units.find(u=>u.kind==='hero'&&u.slot===0)
 Object.assign(hero,{x:-3912,y:-1984,hp:741,maxHp:810,level:3,mp:264,maxMp:305,skillLevels:[2,0,1,0],points:0,gold:80,wood:1,mode:'stop',target:0,auto:false})
 console.log('Start',state.time,state.units.length,state.wave,hero.code)
 await page.addInitScript(state=>{
  localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
  localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low',fps:true}))
 },state)
 await page.goto(url,{waitUntil:'domcontentloaded'})
 page.setDefaultTimeout(65000)
 const tap=key=>page.locator('#'+key).first().tap()
   await page.waitForSelector('#start')
  await tap('resume')
 await page.waitForFunction(()=>document.querySelector('#loading')?.hidden&&document.querySelector('#timer')?.textContent.includes('03:')&&document.querySelector('#auto'),null,{timeout:90000})
 const snap=async tag=>{
  const a=await page.evaluate(()=>Object.fromEntries(['timer','wave','fps19','effects','auto','heal35','portrait','heroName','hud'].map(id=>{
   const e=document.getElementById(id)
   return [id,[e?.textContent.slice(0,95),e?.className]]
  })))
  console.log(tag,JSON.stringify(a))
  await page.screenshot({path:'qa/results/duke-'+tag+'.png',timeout:30000})
 }


 await page.waitForFunction(()=>document.querySelector('#timer').textContent>='03:45',null,{timeout:25000})
 const clock=()=>page.locator('#timer').textContent()
 const zoom=async id=>page.evaluate(id=>{for(let i=0;i<5;i++)document.getElementById(id).click()},id)
 const advance=async seconds=>{
   const start=await clock()
   await page.waitForFunction(({start,seconds})=>{
     const toSeconds=t=>{const [m,s]=t.split(':').map(Number);return m*60+s}
     return toSeconds(document.getElementById('timer').textContent)>=toSeconds(start)+seconds
   },{start,seconds},{timeout:25000})
   console.log('Clock advanced',start,'to',await clock())
 }
 await zoom('plus')
 await advance(3)
 await snap('fixed')
 await zoom('minus')
 await advance(1)
 await zoom('plus')
 await advance(2)
 await page.mouse.move(270,380)
 await page.mouse.down()
 await page.mouse.move(400,390,{steps:4})
 await advance(1)
 await page.mouse.up()
 await advance(1)
 await snap('moved')
 assert.deepEqual(issues,[])
 console.log('PASS close zoom, zoom out/in and move')
}finally{
 await browser.close()
 await local.close()
}
