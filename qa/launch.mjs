import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
const v=Number(process.cwd().split('Judgement-V').pop())
const browser=await chromium()
try{
 await withServer(async({url})=>{
   const p=await browser.newPage({viewport:{width:1120,height:660}})
   const issues=await watch(p)
   p.setDefaultTimeout(28000)
   await p.goto(url)
   await p.waitForSelector('#start')
   assert((await p.title()).endsWith('V'+v))
   assert.equal(await p.locator('#fog22').count(),Number(v>=22))
   await p.click('[data-size="1"]')
   await p.click('#start')
   await p.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:90000})
   await p.click('#shop')
   assert.equal((await p.locator('[data-pin21]').count())>0,v>=21)
   await p.click('#close')
   await p.click('#scores')
   assert.equal((await p.locator('#board').innerText()).includes('Ngoài tầm nhìn'),v>=22)
   await p.click('#close')
   const img=await shot(p,'battle-v'+v)
   assert.deepEqual(issues,[])
   await save('launch-v'+v,{img,issues,version:v})
   console.log('V'+v+' browser OK')
   await p.close()
 })
}finally{await browser.close()}
