import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
const browser=await chromium()
try{
  await withServer(async({url})=>{
    const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
    const issues=await watch(p)
    p.setDefaultTimeout(30000)
    const button=p.locator('#watchClassic40')
    const layouts=[]
    try{
      await p.goto(url)
      await p.click('[data-rules="classic"]')
      await p.click('[data-size="3"]')
      await p.click('[data-team="1"]')
      await p.check('#fog22')
      for(const [width,height] of [[390,844],[844,390],[1280,720]]){
        await p.setViewportSize({width,height})
        await button.scrollIntoViewIfNeeded()
        const box=await button.boundingBox()
        assert.ok(box&&box.x>=0&&box.x+box.width<=width+1&&box.y>=0&&box.y+box.height<=height+1,JSON.stringify(box))
        layouts.push({width,height,box})
        if(width===1280)await shot(p,'menu-v40')
      }
      const ready=()=>p.waitForFunction(()=>document.querySelector('#loading')?.hidden&&document.querySelector('#timer')?.textContent>='00:02',null,{timeout:90000})
      await button.tap()
      await ready()
      const menu=p.locator('#watch19')
      const tactic=p.locator('#tactic40')
      assert.ok((await tactic.innerText()).length>2)
      const label=await tactic.innerText()
      console.log('Tracking',label,await p.locator('.character .stats strong').innerText())
      assert.equal(await menu.locator('option').count(),6)
      const initial=await menu.inputValue()
      assert.equal(initial,'5')
      await menu.selectOption({index:1})
      assert.equal(await menu.inputValue(),'1')
      await p.waitForFunction(()=>document.querySelector('#timer').textContent>='00:36',null,{timeout:240000})
      await p.waitForFunction(()=>[...document.querySelectorAll('#portrait img,.skill img')].every(img=>img.complete&&img.naturalWidth>0),null,{timeout:30000})
      console.log('First wave', await p.locator('#timer').innerText(),await menu.locator('option:checked').innerText())
      console.log('Decision',await tactic.innerText())
      await shot(p,'wave-v40')
      await menu.selectOption({index:4})
      await p.waitForFunction(()=>document.querySelector('#timer').textContent>='00:46',null,{timeout:65000})
      await shot(p,'clash-v40')
      for(const [width,height] of [[844,390],[390,844],[1280,720]]){
        await p.setViewportSize({width,height})
        const rect=await tactic.boundingBox()
        assert.ok(rect&&rect.x>=0&&rect.y>0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height,JSON.stringify(rect))
        if(width===844)await shot(p,'mobile-v40')
      }
      await p.tap('#menu')
      assert.equal(await p.locator('#save').count(),0)
      await p.tap('#quit')
      await button.waitFor()
      await p.tap('[data-rules="fast"]')
      assert.equal(await button.count(),0)
      await p.tap('[data-rules="classic"]')
      await p.tap('#start')
      await ready()
      assert.equal(await menu.count(),0)
      assert.equal(await tactic.count(),0)
      await p.tap('#menu')
      await p.locator('#save').waitFor()
      assert.deepEqual(issues,[])
      console.log(JSON.stringify({layouts,initial,label,issues}))
      await save('classic-v40',{layouts,initial,label,issues})
    }catch(e){
      console.log(issues,await p.locator('body').innerText().catch(()=>''));throw e
    }finally{await p.close()}
  })
}finally{await browser.close()}
