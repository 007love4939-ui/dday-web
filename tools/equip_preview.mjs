// Isolate the production shop and command handlers from WebGL and the other menus.
import { chromium, root, artifacts } from '../qa/fixture.mjs'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import {ITEMS} from '../public/data.js'
import {recommended} from '../public/equipment.js'
const boots=ITEMS.find(d=>d.id===recommended({code:'Hmkg'})[0])
const browser=await chromium()
try {
  for(const [width,height] of [[1280,720],[844,390],[360,740]]){
    const errors=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<900})
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>errors.push(String(e)))
    await page.route('http://127.0.0.1/**',async route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/store19.css">
        <div id="veil"><section id="modal" class="panel store"></section></div>
        <script type="module">
          import {openStore,updateStore} from '/store19.js'
          import {transact} from '/equipment.js'
          const h={id:1,kind:'hero',team:0,code:'Hmkg',gold:1900,wood:12,items:[],hp:460,maxHp:1200,mp:200,maxMp:400,level:3,damage:65,armor:2,speed:270}
          const s={time:5,units:[h]}
          const api={emit:()=>{},heal:(a,b,d)=>b.hp=Math.min(b.maxHp,b.hp+d)}
          const issue=a=>{const err=transact(s,h,a,api);if(err)throw Error(err);updateStore(h)}
          function modal(k,title,html){
            document.getElementById('modal').innerHTML='<div class="modalHead"><h2>'+title+'</h2><button class="square">×</button></div><div class="scroll">'+html+'</div>'
          }
          openStore({h,issue,modal})
        </script>`})
      const contentType=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'image/png'
      await route.fulfill({contentType,body:await readFile(join(root,'public',path))})
    })
    await page.goto('http://127.0.0.1/',{waitUntil:'domcontentloaded',timeout:120000})
    if(errors.length)throw Error(errors.join('; '))
    const click=selector=>width<900?page.tap(selector):page.click(selector)
    const purchase=async id=>{await click('[data-catalog="'+id+'"]');await click('[data-buy="'+id+'"]')}
    for(const id of boots.recipe.parts)await purchase(id)
    await click('[data-catalog="'+boots.id+'"]')
    await page.screenshot({path:join(artifacts,'equipment-'+width+'.png')})
    await click('[data-craft="'+boots.id+'"]')
    assert.equal(await page.locator('[data-pocket="0"]').getAttribute('title'),boots.name)
    await page.fill('.eq-search','hslv')
    await purchase('hslv')
    await click('[data-pocket="1"]')
    await click('[data-use="1"]')
    assert.equal(await page.locator('[data-pocket="1"]').getAttribute('title'),'Ô trống')
    await click('[data-pocket="0"]')
    await click('[data-sell="0"]')
    assert.equal(await page.locator('[data-pocket="0"]').getAttribute('title'),'Ô trống')
    await click('[data-equip-tab="all"]')
    assert.equal(await page.locator('[data-catalog]').count(),83)
    assert.deepEqual(errors,[])
    const widthDifference=await page.locator('#store19').evaluate(el=>el.scrollWidth-el.clientWidth)
    assert(widthDifference<2)
    console.log({width,height,craft:true,potion:true,sale:true,errors})
    await page.close()
  }
}finally{await browser.close()}
