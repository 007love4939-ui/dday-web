import assert from 'node:assert/strict'
import {chromium,watch,save,shot,withServer} from './fixture.mjs'
const browser=await chromium()
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1,hasTouch:true,isMobile:true})
  const issues=await watch(page)
  try{
   await page.goto(url)
   await page.locator('#solo').waitFor()
   const tap=s=>page.locator(s).filter({visible:true}).tap()
   await tap('[data-size="5"]')
   await tap('[data-rules="classic"]')
   await tap('#start')
   await page.waitForFunction(()=>document.querySelector('#loading')?.hidden&&document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:125000})
   const image=await shot(page,'mobile28')
   await tap('#menu')
   await tap('#save')
   const positions=await page.evaluate(async()=>{
    const {state,journal}=JSON.parse(localStorage.getItem('dday24:solo'))
    const {atFountain}=await import('./fountains28.js')
    const start=journal.initial.units.filter(u=>u.kind==='hero')
    return {count:start.filter(u=>atFountain(state,u)).length,first:start.map(u=>[u.team,u.x,u.y]),time:state.time}
   })
   assert.equal(positions.count,10)
   assert.deepEqual(issues,[])
   console.log('Touch Solo 5v5',positions,'OK')
   await save('mobile28',{positions,image,issues})
  }finally{await page.close()}
 })
}finally{await browser.close()}
