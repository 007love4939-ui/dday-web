import { chromium, root, artifacts } from './fixture.mjs'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium()
try {
  for(const [width,height] of [[1280,720],[844,390],[360,740]]){
    const errors=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<900})
    page.setDefaultTimeout(60000)
    page.on('pageerror',e=>errors.push(String(e)))
    await page.route('http://127.0.0.1/**',async route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/store19.css"><link rel="stylesheet" href="/classicShop19.css">
        <div id="veil"><section id="modal" class="panel store"></section></div>
        <script type="module">
          import {openStore,updateStore} from '/store19.js'
          import {command,createGame} from '/sim.js'
          const s=window.s=createGame({size:2,slots:[{id:0,team:0,hero:'Hmkg'},{id:1,team:0,hero:'Hamg',name:'Minh'},{id:5,team:1}]})
          const h=window.h=s.units.find(u=>u.kind==='hero'&&u.slot===0)
          h.gold=5000;h.wood=100
          const issue=a=>{const err=command(s,0,a);if(err)throw Error(err);updateStore(h)}
          function modal(k,title,html){
            document.getElementById('modal').innerHTML='<div class="modalHead"><h2>'+title+'</h2><button class="square">×</button></div><div class="scroll">'+html+'</div>'
          }
          openStore({h,issue,modal,getState:()=>s})
          window.update=()=>updateStore(h)
        </script>`})
      const contentType=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'image/png'
      await route.fulfill({contentType,body:await readFile(join(root,'public',path))})
    })
    await page.goto('http://127.0.0.1/',{waitUntil:'domcontentloaded',timeout:120000})
    if(errors.length)throw Error(errors.join('; '))
    const click=selector=>width<900?page.tap(selector):page.click(selector)
    const tab=id=>click('[data-equip-tab="'+id+'"]')
    const buy=async id=>{await click('[data-offer="'+id+'"]');await click('[data-purchase="'+id+'"]')}
    const check=async name=>{
      await page.screenshot({path:join(artifacts,'cs-'+width+'-'+name+'.png')})
      assert.deepEqual(errors,[])
      const sizes=await page.locator('#store19,.eq-detail,.eq-stock').evaluateAll(els=>els.map(el=>el.scrollWidth-el.clientWidth))
      console.log(width,name,sizes)
      assert(sizes.every(x=>x<2))
    }
    await tab('tomes')
    await buy('tst2')
    await check('tomes')
    assert.equal(await page.evaluate(()=>h.tomes.str),2)
    await tab('trade')
    await buy('I00G')
    await click('[data-offer="share"]')
    await page.fill('[data-amount="gold"]','50')
    await page.fill('[data-amount="wood"]','5')
    await check('trade')
    await click('[data-send]')
    assert.equal(await page.evaluate(()=>h.gold),3800)
    await tab('forces')
    await check('forces')
    await buy('u00H')
    await buy('hpea')
    assert.equal(await page.evaluate(()=>s.units.some(u=>u.worker)),true)
    await click('[data-purchase="wr19"]')
    assert.equal(await page.evaluate(()=>h.pauseRepairs),true)
    await check('repair')
    await click('[data-purchase="nr19"]')
    assert.equal(await page.isDisabled('[data-purchase="hpea"]'),true)
    await page.fill('.eq-search','stwp')
    await click('[data-catalog="stwp"]')
    const before=await page.evaluate(()=>h.gold)
    await click('[data-buy="stwp"]')
    assert.equal(await page.evaluate(()=>h.gold),before-400)
    assert.equal(await page.isDisabled('[data-buy="stwp"]'),true)
    await click('[data-pocket="0"]')
    await click('[data-sell="0"]')
    assert.equal(await page.evaluate(()=>h.gold),before-200)
    await tab('tomes')
    await page.evaluate(()=>{s.time=1755;update()})
    await buy('tstr')
    await page.fill('.eq-search','hslv')
    await click('[data-catalog="hslv"]')
    await click('[data-buy="hslv"]')
    await tab('tomes')
    await click('[data-pocket="0"]')
    await click('[data-sell="0"]')
    assert.equal(await page.evaluate(()=>h.items.length),0)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
