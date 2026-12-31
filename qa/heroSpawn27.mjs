import assert from 'node:assert/strict'
import {chromium,watch,save,shot,withServer} from './fixture.mjs'
import {createGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'

const evidence=[]
const browser=await chromium()
try{
 await withServer(async({url})=>{
  for(const team of [0,1]){
   const name=team?'spawn27-dark':'spawn27-light',slot=team*5
   const state=createGame({rules:'classic',size:5,seed:777,slots:[0,1].flatMap(t=>
    HEROES.filter(h=>h.team===t).slice(0,5).map((h,i)=>({id:t*5+i,team:t,hero:h.id,name:h.name,bot:false})))})
   if(team)for(const h of state.units.filter(u=>u.kind==='hero'&&u.team===team))
      Object.assign(h,{x:0,y:-1952,respawn:.35,hp:0,mp:0})
   const ctx=await browser.newContext({viewport:{width:1280,height:720}})
   const page=await ctx.newPage(),issues=await watch(page)
   page.setDefaultTimeout(50000)
   try {
    await page.addInitScript(({state,slot})=>localStorage.setItem('dday24:solo',JSON.stringify({state,slot})),{state,slot})
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:80000})
    await page.locator('#resume').click()
    await page.waitForFunction(()=>document.querySelector('#loading').hidden&&/00:0[1-9]/.test(document.querySelector('#timer')?.textContent),null,{timeout:90000})
    const image=await shot(page,name)
    await page.locator('#menu').click()
    await page.locator('#save').click()
    const {units,time}=await page.evaluate(()=>JSON.parse(localStorage.getItem('dday24:solo')).state)
    const positions=units.filter(h=>h.kind==='hero'&&h.team===team).map(h=>[h.x,h.y,h.hp])
    assert.equal(positions.length,5)
    assert.deepEqual(positions[0].slice(0,2),team?[6128,-2176]:[-5280,-1792])
    assert.ok(positions.every(p=>p[2]>0))
    assert.equal(new Set(positions.map(p=>p.slice(0,2).join(','))).size,5)
    assert.deepEqual(issues,[])
    evidence.push({team,time,positions,image,issues})
    console.log(name,positions,'OK')
    await save('heroSpawn27',evidence)
   }catch(e){
    console.log(name,issues.slice(-4),(await page.locator('body').innerText()).slice(-300))
    await page.screenshot({path:'qa/results/'+name+'-error.png'})
    throw e
   }finally{await ctx.close()}
  }
 })
}finally{await browser.close()}
