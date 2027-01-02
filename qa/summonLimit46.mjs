import assert from 'node:assert/strict'
import {chromium,watch,save,shot,withServer} from './fixture.mjs'
import {setup} from '../tests/summonArmy46.mjs'
import {soloKey} from '../public/storage24.js'

await withServer(async({url})=>{
 const browser=await chromium(),results=[]
 try{
  for(const [owned,rank,touch] of [[14,1,false],[13,4,true]]){
   const {s:state,slot,index}=setup('AHwe',owned,rank)
   const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
   const errors=await watch(page)
   const click=sel=>touch?page.locator(sel).tap():page.locator(sel).click()
   try{
    await page.addInitScript(({state,slot,touch,key})=>{
      localStorage.setItem(key,JSON.stringify({state,slot}))
      localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low'}))
      localStorage.setItem('judgement.touch.v24',JSON.stringify({mode:touch?'moba':'rts'}))
    },{state,slot,touch,key:soloKey})
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:75000})
    await click('#resume')
    await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:90000})
    const sel='#skill'+index,badge='#cd'+index
    const before=await page.locator(badge).textContent()
    const desc=await page.locator(sel).getAttribute('aria-description')
    await shot(page,'limit46-'+owned)
    console.log({owned,before,desc,errors})
    assert.equal(before,owned===14?'Đầy':'1/2')
    // A touch event may finish its browser round trip after the toast disappears.
    await page.evaluate(()=>{
      const toast=document.querySelector('#toast')
      const observer=new MutationObserver(()=>{
        if(!toast.hidden&&toast.getClientRects().length){
          window.visibleNotice=toast.textContent
          observer.disconnect()
        }
      })
      observer.observe(toast,{childList:true,attributes:true,attributeFilter:['hidden']})
    })
    await click(sel)
    await page.waitForFunction(expected=>window.visibleNotice===expected,desc,{timeout:8000})
    await shot(page,'limit46-after-'+owned)
    await click('#menu')
    await click('#save')
    const data=await page.evaluate(key=>{
     const {state,slot,journal}=JSON.parse(localStorage.getItem(key))
     const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
     return {casts:journal.orders.filter(o=>o[1].type==='cast').length,cd:h.cd[1],summons:state.units.filter(u=>u.owner===h.id&&u.summonedBy==='AHwe').length}
    },soloKey)
    console.log(data,errors)
    assert.equal(data.casts,owned===14?0:1)
    assert.equal(data.summons,data.casts)
    assert.equal(data.cd>0,owned===13)
    assert.deepEqual(errors,[])
    results.push({owned,touch,before,desc,...data,errors})
    await save('limit46',results)
   }catch(e){
     console.log(errors,await page.locator('#hud').innerText().catch(()=>null))
     await shot(page,'limit46-problem-'+owned)
     throw e
   }finally{await page.close()}
  }
 }finally{await browser.close()}
})
