import assert from 'node:assert/strict'
import {chromium,watch,shot,save} from './fixture.mjs'
import {createServer} from '../server.mjs'
import {createGame,step,command} from '../public/sim.js'
import {HEROES} from '../public/data.js'
const server=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
const browser=await chromium()
try{
 const url='http://127.0.0.1:'+(await server.listen()).port
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
 const issues=await watch(page),pictures=[]
 page.setDefaultTimeout(70000)
 const slots=[0,1].map(team=>({id:team*5,team,hero:HEROES.find(u=>u.team===team).id,bot:false}))
 const state=createGame({rules:'classic',size:1,slots,seed:55,fog:true})
 Object.assign(state,{time:1921.95,phase:9,special:11,nextRegular:2100,nextWave:2100,nextIncome:2100,tithe:true,ritual50:2})
 step(state,.05)
 const h=state.units.find(u=>u.slot===0),g=state.units.find(u=>u.giant50&&u.team===1)
 Object.assign(h,{x:g.x-75,y:g.y,damage:999999,attackFactor:.25})
 command(state,0,{type:'attack',target:g.id})
 step(state,1.5)
 assert.equal(h.classicPoints,5)
 console.log('gold paid',h.earned,'score',state.score,'points',h.classicPoints)
 await page.goto(url)
 await page.evaluate(async state=>{
    const {storageKey}=await import('./storage24.js')
    localStorage.setItem(storageKey('solo'),JSON.stringify({state,slot:0}))
 },state)
 await page.reload()
 await page.locator('#resume').click()
 await page.waitForSelector('#hud',{state:'visible'})
 const board=page.locator('#hud [id*="board" i], #hud [data-action="board"], #hud [title*="Bảng điểm"], #hud [aria-label*="Bảng điểm"]')
 console.log('HUD',await page.locator('#hud').evaluate(el=>[el.innerText.slice(0,200),[...el.querySelectorAll('button')].map(e=>e.id).slice(0,24)]))
 if(await board.count())await board.first().click()
 else await page.keyboard.press('Tab')
 const row=page.locator('#board [data-slot34="0"] .classicPoints')
 await row.waitFor({state:'visible',timeout:12000})
 assert.equal((await row.innerText()).trim(),'5 điểm')
 for(const [width,height] of [[1280,720],[390,844]]){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))))
   const bounds=await row.boundingBox()
   assert.ok(bounds&&bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width)
   pictures.push(await shot(page,'ritual50-points-'+width))
 }
 await save('ritual50-interface',{issues,pictures})
 assert.deepEqual(issues,[])
}catch(e){console.log(e.message.slice(0,400));for(const c of browser.contexts())for(const p of c.pages())console.log(await p.locator('body').innerText().then(t=>t.slice(0,450)).catch(()=>''));throw e}
finally{await browser.close();await server.close()}
