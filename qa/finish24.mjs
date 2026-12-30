import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
const report=[]
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const issues=await watch(page)
  page.setDefaultTimeout(60000)
  await page.goto(url)
  await page.locator('#start').waitFor()
  const transition=await page.evaluate(async()=>{
   const {createGame}=await import('./sim.js')
   const {recorder}=await import('./replay24.js')
   const slots=[{team:0,id:0,name:'Hải',bot:false},{team:1,id:5,bot:true}]
   const s=createGame({rules:'classic',size:1,fog:true,slots,seed:189})
   const keep=s.units.find(u=>u.kind==='base'&&u.team===1),h=s.units.find(u=>u.slot===0)
   Object.assign(h,{x:keep.x-60,y:keep.y,damage:900000,range:500,mode:'attack',target:keep.id,spawnUntil:0,cdAttack:0})
   Object.assign(keep,{hp:1,spawnUntil:0,invulnerable:false})
   const journal=recorder(s,0).data
   localStorage.setItem('dday24:solo',JSON.stringify({state:s,slot:0,journal}))
   return journal.id
  })
  await page.reload()
  await page.click('#resume')
  await page.locator('#modal.result #exit').waitFor({timeout:80000})
  await page.waitForFunction(()=>localStorage.getItem('dday24:recordings'))
  await page.click('#exit')
  const get=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dday24:career')))
  let data=await get()
  assert.equal(data.history.length,1)
  assert.equal(data.history[0].replayId,transition)
  assert.equal(data.points,20)
  await page.click('#profile24')
  await page.click('#career24 [data-page="1"]')
  report.push(await shot(page,'history24'))
  await page.click('#career24 [data-replay]')
  await page.locator('#playback24').waitFor()
  await page.waitForFunction(()=>document.querySelector('#toggle24')?.textContent==='Từ đầu',null,{timeout:70000})
  assert.equal(await page.locator('#modal.result #exit').count(),0)
  await page.click('#leave24')
  assert.deepEqual(await get(),data)
  assert.deepEqual(issues,[])
  console.log('Result, local rank, history and replay pass')
  await save('finish24',{issues,report,points:data.points})
  await page.close()
 })
}finally{await browser.close()}
