import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
const browser=await chromium(),checks=[]
try{
 await withServer(async({url})=>{
 for(const touch of [false,true]){
   const tag=touch?'mobile':'desktop'
   const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
   const issues=await watch(p)
   p.setDefaultTimeout(25000)
   const tap=async selector=>{const e=p.locator(selector);await (touch?e.tap():e.click())}
   try{
    await p.goto(url)
    await p.waitForSelector('#start')
    await tap('[data-size="1"]')
    await tap('#roster')
    await tap('[data-hero="Hamg"]')
    await p.waitForSelector('#veil',{state:'hidden'})
    await tap('#start')
    await p.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:90000})
    await tap('#learnOpen')
    await tap('[data-learn="2"]')
    const read=()=>p.locator('#learnBody').innerText()
    const table=await read()
    console.log(tag,table.slice(0,430))
    assert.match(table,/Brilliance Aura/)
    assert.match(table,/0,75/)
    assert.match(table,/Kích hoạt tự động/)
    assert.doesNotMatch(table,/Khi bật|Vùng bật|NaN|undefined/)
    const img=await shot(p,'effects25-'+tag)
    await tap('#learnConfirm')
    await p.locator('#rank2 .lit').first().waitFor({state:'attached'})
    if(await p.locator('#learnLater').isVisible())await tap('#learnLater')
    await p.waitForFunction(()=>[...document.querySelectorAll('[data-effects]')].some(x=>x.dataset.effects?.includes('Hồi mana')))
    await tap('#menu')
    await tap('#save')
    const result=await p.evaluate(()=>{
      const {slot,state}=JSON.parse(localStorage.getItem('dday24:solo'))
      const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
      return {rules:state.rules,code:h.code,ranks:h.skillLevels,fx:h.fx25,cd:h.cd[2]}
    })
    assert.equal(result.rules,'classic')
    assert.equal(result.code,'Hamg')
    assert.equal(result.fx.brilliance,.75)
    assert.equal(result.cd,0)
    assert.deepEqual(issues,[])
    console.log(tag,result)
    checks.push({img,result,issues})
    await save('effects25',checks)
   }catch(err){
    console.log(issues,(await p.locator('body').innerText()).slice(-440))
    await p.screenshot({path:'qa/results/effects25-'+tag+'-error.png'})
    throw err
   }finally{await p.close()}
 }
 })
}finally{await browser.close()}