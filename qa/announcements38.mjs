import {chromium,watch,save} from './fixture.mjs'
import assert from 'node:assert/strict'
import {createServer} from '../server.mjs'
import {expected,titles,duel,instrument} from './announcerFixture38.mjs'
const server=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
const browser=await chromium()
const report=[]
try{
 const url='http://127.0.0.1:'+(await server.listen()).port
 for(const i of [0,1,2,3]){
   const page=await browser.newPage({viewport:i%2?{width:844,height:390}:{width:1100,height:690}})
   const issues=await watch(page)
   await instrument(page,duel(i))
   await page.goto(url,{waitUntil:'domcontentloaded'})
   await page.locator('#resume').click({timeout:30000})
   await page.waitForFunction(()=>qa.titles.length&&qa.played.length&&qa.alpha>.5,null,{timeout:45000})
   await page.screenshot({path:'qa/results/v38-'+i+'.png'})
   await page.waitForFunction(()=>qa.played[0].end,null,{timeout:10000})
   const log=await page.evaluate(()=>({...qa,dup:!!document.querySelector('#banner19'),feed:document.querySelector('#feed')?.textContent}))
   console.log('duel',i,JSON.stringify({log,issues:issues.slice(0,2)}))
   report.push({log,issues})
   assert.deepEqual(log.titles,[titles[i]+' · Muradin'])
   assert.deepEqual(log.played.map(x=>x.name),[expected[i]])
   assert.equal(log.dups,0)
   assert.equal(log.dup,false)
   assert.ok(log.peak>.02)
   assert.deepEqual(issues,[])
   if(i===0){
     const results=await page.evaluate(async()=>{
       const s=await import('/sfx.js')
       const ev={kind:'announce',text:'Triple Kill · Muradin'}
       const wait=ms=>new Promise(r=>setTimeout(r,ms))
       s.setMuted(true);s.soundEvent(ev);await wait(90)
       s.setMuted(false);s.setEffectsVolume(0);s.soundEvent(ev);await wait(90)
       s.setEffectsVolume(.65);s.soundEvent({kind:'announce',text:'Đã cấm sửa nhà cho cả hai phe'});await wait(90)
       const before=qa.played.length
       s.soundEvent(ev);s.stopAudio('battle');await wait(150)
       const cancelled=qa.played.length
       s.soundEvent(ev);await wait(225);s.setMuted(true);await wait(250)
       return {before,cancelled,count:qa.played.length,end:qa.played.at(-1).end-qa.played.at(-1).at}
     })
     console.log('muted and stopped',results)
     assert.equal(results.before,1)
     assert.equal(results.cancelled,1)
     assert.equal(results.count,2)
     assert.ok(results.end<.75)
   }
   await page.close()
 }
 await save('announcements38',report)
}finally{await browser.close();await server.close()}
