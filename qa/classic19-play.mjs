import { chromium, watch, withServer, shot, save } from './fixture.mjs'
import assert from 'node:assert/strict'

process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
async function run(url,touch){
  const name=touch?'classic19-phone':'classic19-desktop'
  const viewport=touch?{width:844,height:390}:{width:1366,height:768}
  const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch})
  const issues=await watch(page)
  page.setDefaultTimeout(40000)
  const tap=s=>{
    const el=page.locator(s).filter({visible:true})
    return touch?el.tap():el.click()
  }
  const capture=id=>shot(page,name+'-'+id)
  const report={viewport,issues}
  try{
    await page.goto(url)
    await page.locator('#solo').waitFor()
    await tap('[data-size="3"]')
    await tap('[data-rules="classic"]')
    await tap('#start')
    await page.waitForFunction(()=>document.querySelector('#loading')?.hidden&&document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:110000})
    await tap('#shop')
    await tap('[data-equip-tab="tomes"]')
    await tap('[data-offer="tst2"]')
    await tap('[data-purchase="tst2"]')
    await page.locator('.cs-totals').waitFor()
    report.shop=await capture('shop')
    await tap('[data-equip-tab="trade"]')
    await tap('[data-offer="share"]')
    await page.locator('[data-amount="gold"]').fill('50')
    await tap('[data-send]')
    await tap('#close')
    await tap('#menu')
    await tap('#save')
    const snap=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dday24:solo')))
    const {state,slot}=await snap()
    const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
    assert.equal(state.rules,'classic')
    assert.equal(h.tomes.str,2)
    assert.equal(h.gold,400)
    assert.equal(h.wood,0)
    assert.equal(h.xp,0)
    report.stats=[h.code,h.gold,h.wood,h.str,h.maxHp]
    await page.reload()
    await tap('#home #resume')
    await page.waitForFunction(()=>document.querySelector('#loading')?.hidden && document.querySelector('#hud #timer'),null,{timeout:90000})
    await tap('#menu')
    await tap('#save')
    const after=(await snap()).state.units.find(u=>u.kind==='hero'&&u.slot===slot)
    assert.equal(after.tomes.str,2)
    assert.equal(after.gold,400)
    assert.equal(after.str,h.str)
    await tap('#modal #resume')
    await page.locator('#veil').waitFor({state:'hidden'})
    report.field=await capture('field')
    assert.deepEqual(issues,[])
    console.log(name,JSON.stringify(report))
  }catch(error){
    console.log((await page.locator('body').innerText()).slice(0,1150),issues.slice(0,5))
    await capture('problem').catch(()=>{})
    throw error
  }finally{await save(name,report);await page.close()}
}
try{await withServer(async({url})=>{
  for(const touch of [false,true])await run(url,touch)
})}finally{await browser.close()}
