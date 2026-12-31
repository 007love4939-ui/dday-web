import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
const browser=await chromium()
try{
  await withServer(async({url})=>{
    const results=[]
    for(const size of [1,3,5]){
      const p=await browser.newPage({viewport:{width:1240,height:720}})
      const issues=await watch(p)
      p.setDefaultTimeout(30000)
      try{
        await p.goto(url)
        await p.click('[data-rules="botbattle"]')
        await p.click('[data-size="'+size+'"]')
        await p.click('#start')
        await p.waitForFunction(()=>document.querySelector('#loading').hidden &&
          document.querySelector('#timer')?.textContent>='00:02',null,{timeout:90000})
        const menu=p.locator('#watch19')
        assert.equal(await menu.locator('option').count(),size*2)
        await menu.selectOption({index:size})
        const timer=await p.locator('#timer').innerText()
        if(size===5)await shot(p,'watch5-v31')
        assert.deepEqual(issues,[])
        results.push({size,timer,issues})
        console.log('Bot battle',size,timer)
      }finally{await p.close()}
    }
    await save('botbattle-v31',results)
  })
}finally{await browser.close()}
