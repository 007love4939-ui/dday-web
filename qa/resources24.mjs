import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
import {cost} from '../public/ui.js'

process.env.JUDGEMENT_MDNS='0'
assert.equal((cost(800,0).match(/class="resource24/g)||[]).length,1)
assert.equal((cost(800,6).match(/class="resource24/g)||[]).length,2)
const browser=await chromium()
try {
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true})
  const problems=await watch(page),screens=[]
  page.setDefaultTimeout(20000)
  const click=async selector=>page.locator(selector).filter({visible:true}).first().click()
  async function snap(label,selector){
    screens.push(await shot(page,'res24-'+label,selector?page.locator(selector):null))
  }
  async function verify(selector,files){
    const icons=await page.locator(selector+' .resource24').evaluateAll(async list=>Promise.all(list.map(async node=>{
      const bg=getComputedStyle(node).backgroundImage
      const img=new Image()
      img.src=bg.slice(5,-2)
      await img.decode()
      const r=node.getBoundingClientRect()
      return [img.src.split('/').pop(),img.naturalWidth,r.width,r.height,node.getAttribute('aria-label')]
    })))
    assert.deepEqual(icons.map(i=>i[0]),files,selector+' '+JSON.stringify(icons))
    assert.ok(icons.every(([,n,w,h,a])=>n===32 && w>=12 && Math.abs(w-h)<1 && !!a))
  }
  async function fit(width,height){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const rects=await page.evaluate(()=>['shop','quick21','scores','minimap'].map(id=>{
      const r=document.getElementById(id)?.getBoundingClientRect()
      return r&&r.width?[r.left,r.top,r.right,r.bottom]:null
    }))
    const [shop,quick,scores,map]=rects
    console.log(width,height,JSON.stringify(rects))
    assert.ok(shop[0]>=0 && shop[2]<=scores[0]+.5 && shop[3]<=map[1]+.5)
    if(quick)assert.ok(quick[2]<=scores[0]+.5 && quick[0]>=shop[2]-.5)
  }
  try{
   await page.goto(url)
   await click('[data-rules=classic]')
   await click('[data-size="2"]')
   await click('#start')
   await page.waitForFunction(()=>document.querySelector('#loading').hidden && document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:115000})
   const both=['ResourceGold.png','ResourceLumber.png']
   await verify('#wallet',both)
   assert.equal((await page.locator('#wallet > .wood').innerText()).trim(),'0')
   await page.locator('#shop').screenshot({path:'qa/results/res24-wallet.png'})
   await snap('desktop')
   await click('#scores')
   await page.locator('.rankRow .gold .resource24').first().waitFor()
   await click('#close')
   await click('#shop')
   await verify('#balance',both)
   await page.locator('[data-pin21]').first().waitFor()
   await click('[data-pin21]')
   await page.locator('.eq-tabs button').filter({hasText:'Đổi'}).first().click()
   await verify('[data-offer="I00G"]',['ToolTipGoldIcon.png'])
   await verify('[data-offer="I00H"]',['ToolTipLumberIcon.png'])
   await snap('trade')
   await click('[data-offer="share"]')
   await page.locator('.cs-funds .resource24').first().waitFor()
   await click('#close')
   await page.locator('#quick21').waitFor()
   await fit(844,390)
   await snap('mobile')
   await click('#shop')
   await verify('#balance',both)
   await page.locator('.eq-tabs button').filter({hasText:'Đổi'}).first().click()
   await snap('mshop')
   await click('#close')
   for(const [w,h] of [[1366,768],[640,360],[568,320],[412,915],[390,844],[360,800],[320,640]])await fit(w,h)
   assert.deepEqual(problems,[])
   await save('res24',{screens,problems})
   console.log('RESOURCE TEST PASS')
  }catch(err){
    console.log('PROBLEMS',problems, (await page.locator('body').innerText()).slice(-550))
    await page.screenshot({path:'qa/results/res24-failure.png'})
    throw err
  }finally{await page.close()}
 })
} finally {await browser.close()}
