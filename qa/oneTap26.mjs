// Exercise real match controls from isolated Solo saves, without touching the player's profile.
import assert from 'node:assert/strict'
import {chromium,watch,save,shot,withServer} from './fixture.mjs'
import {createGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'

const ids=['AHtc','AOws','AEfk','A08Q','A06K','A08N','A02O','T00G','A02D']
const browser=await chromium(), results=[]
async function exercise(url,mode,skills){
 const touch=mode==='touch'
 const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
 try{
  for(const [n,id] of skills.entries()){
   const rules=mode==='mouse'?'fast':mode==='keyboard'?'classic':n%2?'classic':'fast'
   const def=HEROES.find(h=>h.skills.some(d=>d.id===id)), index=def.skills.findIndex(d=>d.id===id),slot=def.team*5
   const state=createGame({rules,seed:77,size:1,slots:[{id:slot,team:def.team,hero:def.id,name:'QA'},
    {id:5-slot,team:1-def.team,hero:def.team?'Hmkg':'Otch',name:'Rival'}]})
   const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
   Object.assign(h,{level:12,points:11,maxMp:3000,mp:1500,hp:1500,maxHp:5000,auto:false,mode:'stop'})
   h.skillLevels[index]=1
   const page=await ctx.newPage(),issues=await watch(page)
   page.setDefaultTimeout(25000)
   const click=sel=>touch?page.locator(sel).tap():page.locator(sel).click()
   try{
    await page.addInitScript(({state,slot,touch})=>{
     localStorage.setItem('dday24:solo',JSON.stringify({state,slot}))
     localStorage.setItem('judgement.touch.v24',JSON.stringify({mode:touch?'moba':'rts'}))
    },{state,slot,touch})
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:75000})
    await click('#resume')
    await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:90000})
    const sel='#skill'+index
    await page.locator(sel).waitFor()
    await page.evaluate(()=>{
     window.aimSeen=false
     const check=()=>{if(document.querySelector('#aim:not([hidden]),#m19Cancel:not([hidden]),.m22Aiming'))window.aimSeen=true}
     const observer=new MutationObserver(check)
     observer.observe(document.querySelector('#hud'),{subtree:true,attributeFilter:['hidden','class']})
     check()
    })
    if(mode==='keyboard')await page.keyboard.press('qwer'[index])
    else await click(sel)
    await page.waitForFunction(i=>Number(document.querySelector('#cd'+i).textContent)>0,index,{timeout:6000})
    assert.equal(await page.evaluate(()=>window.aimSeen),false)
    if(n===0)await shot(page,'one-tap26-'+mode)
    await click('#menu')
    await click('#save')
    const data=await page.evaluate(()=>{
     const {state,slot,journal}=JSON.parse(localStorage.getItem('dday24:solo'))
     const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
     return {code:h.code,orders:journal.orders.map(o=>o[1]).filter(a=>a.type==='cast'),cd:h.cd}
    })
    assert.equal(data.code,h.code)
    assert.deepEqual(data.orders,[{type:'cast',index}])
    assert.ok(data.cd[index]>0)
    assert.deepEqual(issues,[])
    console.log(mode,rules,h.code,id,'OK')
    results.push({mode,rules,id,hero:h.code,index,orders:data.orders,cd:data.cd[index],issues})
    await save('one-tap26',results)
   }catch(err){
    console.log(mode,rules,id,issues.slice(-3),(await page.locator('body').innerText()).slice(-400))
    await page.screenshot({path:'qa/results/one-tap26-'+mode+'-error.png'})
    throw err
   }finally{await page.close()}
  }
 }finally{await ctx.close()}
}
try{
 await withServer(async({url})=>{
   for(const mode of ['touch','keyboard','mouse'])await exercise(url,mode,ids)
 })
 console.log('Verified one accepted cast per input',results.length)
}finally{await browser.close()}
