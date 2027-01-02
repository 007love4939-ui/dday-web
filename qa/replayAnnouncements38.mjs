import {chromium,watch,save} from './fixture.mjs'
import assert from 'node:assert/strict'
import {createServer} from '../server.mjs'
import {expected,titles,duel,instrument} from './announcerFixture38.mjs'
import {step} from '../public/sim.js'
import {recorder} from '../public/replay24.js'
const server=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
const browser=await chromium()
try{
 const url='http://127.0.0.1:'+(await server.listen()).port
 const page=await browser.newPage({viewport:{width:844,height:390}})
 const issues=await watch(page)
 const state=duel()
 const rec=recorder(state,0)
 for(let n=0;n<220;n++){step(state,.05);rec.tick()}
 const data=rec.capture()
 await instrument(page,duel())
 await page.goto(url)
 await page.locator('#solo').waitFor()
 await page.evaluate(async d=>{
   const {archive}=await import('/replay24.js')
   await archive(d)
 },data)
 await page.locator('#replays24').click()
 await page.locator('[data-record="0"]').click()
 await page.waitForFunction(()=>qa.played.length&&qa.alpha>.6,null,{timeout:45000})
 await page.screenshot({path:'qa/results/v38-replay.png'})
 const initial=await page.evaluate(()=>({...qa,bar:document.querySelector('#playback24').getBoundingClientRect().bottom}))
 console.log('playback',JSON.stringify(initial))
 assert.ok(initial.gap>18)
 assert.deepEqual(initial.played.map(s=>s.name),['first-blood'])
 const seek=t=>page.locator('#playback24 input').evaluate((el,t)=>{
   el.value=t
   el.dispatchEvent(new Event('input',{bubbles:true}))
   el.dispatchEvent(new Event('change',{bubbles:true}))
 },t)
 await seek(4)
 await page.waitForTimeout(650)
 const after=await page.evaluate(()=>qa.played.map(x=>x.name))
 assert.deepEqual(after,['first-blood'])
 await seek(0)
 await page.waitForFunction(()=>qa.played.length>1,null,{timeout:7500})
 const again=await page.evaluate(()=>qa.played.map(x=>x.name))
 assert.deepEqual(again,['first-blood','first-blood'])
 await page.locator('#leave24').click()
 await page.waitForFunction(()=>qa.played.at(-1).end!==undefined)
 console.log('seek and leave',after,again)
 await page.close()
 const scene=await browser.newPage({viewport:{width:1050,height:635}})
 const errors=await watch(scene)
 await scene.route(url+'/burst',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'}))
 await instrument(scene,duel())
 await scene.goto(url+'/burst')
 await scene.evaluate(async()=>{
   const {createRenderer}=await import('/renderer.js')
   const {createGame}=await import('/sim.js')
   const game=window.sim=createGame({rules:'training',size:1,slots:[{team:0,id:0,hero:'Hmkg'},{team:1,id:5,hero:'Uear'}],seed:11})
   const view=window.view=createRenderer(document.querySelector('canvas'))
   view.quality('low')
   view.render(game,0,.05)
   await view.ready()
 })
 await scene.mouse.click(240,125)
 await scene.evaluate(async titles=>{
   const {setMuted,setEffectsVolume}=await import('/sfx.js')
   setMuted(false);setEffectsVolume(1)
   for(let i=0;i<4;i++)sim.events.push({kind:'announce',id:++sim.eventId,team:0,t:sim.time,text:titles[i]+' · Muradin',streak:i+1})
   let last=performance.now()
   function frame(now){
     const dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now
     sim.time+=dt;view.render(sim,0,dt)
     window.nextFrame=requestAnimationFrame(frame)
   }
   frame(last)
 },titles)
 await scene.waitForFunction(()=>qa.played.length>=4&&qa.played[3].end,null,{timeout:44000})
 const burst=await scene.evaluate(()=>{
   cancelAnimationFrame(nextFrame)
   view.dispose()
   return qa
 })
 console.log('burst',JSON.stringify(burst))
 assert.deepEqual(burst.played.map(x=>x.name),expected)
 assert.deepEqual(burst.titles,titles.map(t=>t+' · Muradin'))
 for(let i=1;i<4;i++)assert.ok(burst.played[i].at>=burst.played[i-1].at+burst.played[i-1].duration)
 assert.deepEqual([...errors,...issues],[])
 await save('replay-announcements38',{initial,after,again,burst,issues,errors})
 await scene.close()
}finally{await browser.close();await server.close()}
