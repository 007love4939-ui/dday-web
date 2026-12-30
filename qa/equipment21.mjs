import assert from 'node:assert/strict'
import {chromium,withServer,artifacts} from './fixture.mjs'
import {join} from 'node:path'

await withServer(async({url})=>{
  const browser=await chromium()
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(60000)
    await page.route(url+'/',route=>route.fulfill({contentType:'text/html',body:`<!doctype html>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/store19.css"><link rel="stylesheet" href="/classicShop19.css">
      <div id="hud"><div class="topbar"><button id="shop">Mua</button></div></div>
      <div id="veil"><section id="modal" class="panel store"></section></div>
      <script type="module">
        import {openStore,updateStore} from './store19.js'
        import {createGame,command} from './sim.js'
        const s=createGame({rules:'classic',size:1,slots:[{id:0,team:0,hero:'Hmkg'},{id:5,team:1,hero:'Uear'}]})
        const h=window.h=s.units.find(u=>u.slot===0)
        h.gold=10000;h.wood=500
        const issue=a=>{const error=command(s,0,a);if(error)throw Error(error);updateStore(h)}
        const modal=(k,title,html)=>document.getElementById('modal').innerHTML='<div class="modalHead">'+title+'</div><div class="scroll">'+html+'</div>'
        openStore({h,modal,issue,getState:()=>s})
        window.refresh=()=>updateStore(h)
      </script>`}))
    await page.goto(url,{timeout:120000})
    await page.waitForSelector('.eq-counter21')
    await page.evaluate(()=>{
      function open(id){
        const search=document.querySelector('.eq-search')
        search.value=id
        search.dispatchEvent(new Event('input'))
        document.querySelector('[data-catalog="'+id+'"]').click()
        document.querySelector('[data-pin21="'+id+'"]').click()
      }
      open('I02H');open('I028');open('I01S')
    })
    assert.equal(await page.locator('.eq-queue21 button').count(),3)
    assert.equal(await page.locator('.eq-tiers21 button').count(),4)
    assert.equal(await page.locator('[data-buy]').count(),0)
    for(const [width,height] of [[844,390],[360,740],[1280,720]]){
      await page.setViewportSize({width,height})
      const sizes=await page.locator('#store19,.eq-stock,.eq-detail,.eq-rack').evaluateAll(els=>els.map(el=>el.scrollWidth-el.clientWidth))
      console.log('V21',width,sizes)
      assert.ok(sizes.every(x=>x<2))
      if(width===844)await page.screenshot({path:join(artifacts,'v21-shop.png')})
    }
    await page.evaluate(()=>{
      document.getElementById('veil').remove()
      const {x,y}=h
      h.x=h.y=0
      refresh()
      document.getElementById('quick21').click()
      if(h.items.length)throw Error('Remote purchase')
      h.x=x;h.y=y;refresh()
    })
    for(const key of ['I00U','I00Z','I02H']){
      await page.tap('#quick21')
      await page.waitForFunction(id=>h.items.includes(id),key)
      await page.waitForTimeout(320)
    }
    assert.deepEqual(await page.evaluate(()=>[h.items,h.gold,h.wood]),[['I02H'],6000,480])
    assert.match(await page.locator('#quick21').getAttribute('title'),/Gem of Health/)
    assert.deepEqual(errors,[])
    console.log('V21 queue and classic forge OK')
  }finally{await browser.close()}
})
