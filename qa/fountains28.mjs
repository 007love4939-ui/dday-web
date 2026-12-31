import assert from 'node:assert/strict'
import {chromium,watch,save,shot,withServer} from './fixture.mjs'
import {createGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'

const results=[]
const browser=await chromium()
try{
 await withServer(async({url})=>{
  for(const team of [0,1]){
   const name=team?'fountain28-dark':'fountain28-light',slot=team*5
   const state=createGame({rules:'classic',size:1,seed:777,slots:[0,1].map(t=>{
    const hero=HEROES.find(h=>h.team===t)
    return {id:t*5,team:t,hero:hero.id,name:hero.name,bot:false}
   })})
   const h=state.units.find(u=>u.slot===slot&&u.kind==='hero')
   Object.assign(h,{hp:100,mp:20})
   const ctx=await browser.newContext({viewport:{width:1280,height:720}})
   const page=await ctx.newPage(),issues=await watch(page),assets=[]
   page.setDefaultTimeout(55000)
   page.on('response',r=>{if(/nbfl|ndfl|anr[ml]28|font28|fountain28\.wav/.test(r.url()))assets.push(r.url().split('/').pop())})
   page.on('console',m=>{if(m.type()==='warning'&&/MDX|INVALID_|GL_INVALID|WebGL:/.test(m.text()))issues.push(m.text().slice(0,256))})
   try {
    await page.addInitScript(({state,slot})=>localStorage.setItem('dday24:solo',JSON.stringify({state,slot})),{state,slot})
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:80000})
    await page.locator('#resume').click()
    await page.waitForFunction(()=>document.querySelector('#loading').hidden && /^00:0[2-9]/.test(document.querySelector('#timer')?.textContent),null,{timeout:98000})
    await page.mouse.move(960,530)
    const image=await shot(page,name)
    await page.locator('#menu').click()
    await page.locator('#save').click()
    const {units,time}=await page.evaluate(()=>JSON.parse(localStorage.getItem('dday24:solo')).state)
    const hero=units.find(u=>u.slot===slot&&u.kind==='hero')
    console.log(name,time,hero.hp,hero.mp,assets,issues.slice(-4))
    const seconds=Math.floor(time)
    assert.ok(seconds>0)
    assert.ok(Math.abs(hero.hp-h.hp-seconds*(h.maxHp*.02+h.hpRegen))<.001)
    assert.ok(Math.abs(hero.mp-h.mp-seconds*(h.maxMp*.02+h.mpRegen))<.001)
    for(const path of [team?'ndfl.mdx':'nbfl.mdx','anrl28.mdx','anrm28.mdx','fountain28.wav'])assert.ok(assets.includes(path),path)
    assert.deepEqual(issues,[])
    results.push({team,time,hp:hero.hp,mp:hero.mp,assets,image,issues})
    await save('fountains28',results)
   }catch(e){
    console.log(name,issues.slice(-4),(await page.locator('body').innerText()).slice(-300))
    await page.screenshot({path:'qa/results/'+name+'-error.png'})
    throw e
   }finally{await ctx.close()}
  }
 })
}finally{await browser.close()}
