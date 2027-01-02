import {chromium,watch,shot,withServer} from './fixture.mjs'
import {createGame} from '../public/sim.js'
import {applyClassicUnit} from '../public/events19.js'
import assert from 'node:assert/strict'

const state=createGame({rules:'classic',size:1,seed:77,fog:false,slots:[{id:0,hero:'Hmkg',team:0,name:'Muradin'},{id:5,hero:'Ulic',team:1,name:'Lich'}]})
const [h,b]=state.units.filter(u=>u.kind==='hero')
Object.assign(h,{x:-260,y:-1930,mode:'stop',bot:false,auto:false,spawnUntil:0})
Object.assign(b,{x:3000,y:-1930,mode:'stop',bot:false,auto:false,spawnUntil:0})
state.nextWave=state.nextRegular=240
function add(dx,props){
 const u=applyClassicUnit(state,{id:++state.uid,kind:'creep',team:0,x:h.x+dx,y:h.y+80,owner:h.id,code:'hfoo',lane:1,mode:'stop',attackAt:0,scanAt:0,facing:0,stun:0,anim:'stand',target:0})
 state.units.push(Object.assign(u,props))
 return u.id
}
const hired=add(-130,{hired:true,name:'Lính thuê'})
const summon=add(-220,{expires:240})
const ship=add(-75,{hired:true,mapCode:'nC09',scout30:true,code:'nbzd',damage:0,flying:true})
const worker=add(190,{hired:true,mapCode:'hpea',worker:true})
add(290,{hired:true,owner:b.id}) // A wrong owner is not selectable.
const browser=await chromium()
try{
 await withServer(async({url})=>{
   const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true})
   const issues=await watch(page)
   page.setDefaultTimeout(90000)
   const open=()=>page.tap('#squad44')
   const op=key=>page.tap('[data-op44="'+key+'"]')
   const card=id=>page.locator('[data-unit44="'+id+'"]')
   try{
     await page.addInitScript(state=>{
       localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
       localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low'}))
       localStorage.setItem('judgement.touch.v24',JSON.stringify({mode:'moba'}))
     },state)
     await page.goto(url)
     await page.click('#resume')
     await page.waitForFunction(()=>document.querySelector('#loading')?.hidden&&document.querySelector('#timer')?.textContent>'00:00',null,{timeout:90000})
     await open()
     assert.equal(await page.locator('[data-unit44]').count(),4)
     await op('all')
     for(const [width,height] of [[844,390],[390,844],[320,568],[568,320],[1366,768]]){
       await page.setViewportSize({width,height})
       await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
       const result=await page.evaluate(()=>{
         const panel=document.getElementById('troops44'),r=panel.getBoundingClientRect()
         return {fits:r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0&&panel.scrollWidth<=panel.clientWidth+1,
           clipped:[...panel.querySelectorAll('button:not([data-unit44])')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+1).map(b=>b.dataset.op44),
           w:r.width,h:r.height,scroll:panel.scrollWidth-panel.clientWidth}
       })
       console.log(width,height,result)
       assert.ok(result.fits)
       assert.deepEqual(result.clipped,[])
       if(width===844||width===390||width===1366)await shot(page,'squad44-'+width)
     }
     await page.setViewportSize({width:844,height:390})
     await op('hire')
     assert.equal(await card(hired).getAttribute('aria-pressed'),'true')
     await op('multi')
     await card(summon).tap()
     assert.equal(await page.locator('[data-unit44][aria-pressed=true]').count(),2)
     await op('load')
     await page.tap('[data-ship44="'+ship+'"]')
     await open()
     await page.waitForFunction(()=>document.querySelectorAll('[data-unit44]').length===2)
     await card(ship).tap()
     await op('drop')
     await open()
     await page.waitForFunction(()=>document.querySelectorAll('[data-unit44]').length===4)
     await card(worker).tap()
     await op('autoRepair')
     await page.keyboard.press('g')
     await op('summon')
     await op('move')
     assert.equal(await page.evaluate(()=>document.elementFromPoint(275,195).id),'game')
     await page.touchscreen.tap(275,195)
     assert.equal(await page.evaluate(()=>document.elementFromPoint(275,195).id),'m19MoveZone')
     await open()
     await op('all')
     await op('lane0')
     await open()
     await op('attack')
     await page.keyboard.press('Escape')
     assert.ok(await page.locator('#troops44').isVisible())
     await op('stop')
     await open()
     await op('follow')
     await page.tap('#menu')
     await page.tap('#save')
     const commands=await page.evaluate(()=>JSON.parse(localStorage.getItem('dday24:solo')).journal.orders.map(o=>o[1]))
     console.log(commands)
     assert.deepEqual(commands.map(a=>a.op),['load','unload','repair','move','lane','stop','follow'])
     assert.deepEqual(commands[0].ids,[hired,summon])
     assert.equal(commands[0].target,ship)
     assert.deepEqual(commands[1].ids,[ship])
     assert.deepEqual(commands[2].ids,[worker])
     assert.deepEqual(commands[3].ids,[summon])
     assert.equal(commands[4].lane,0)
     assert.deepEqual(issues,[])
   }catch(e){console.log(issues,await page.locator('body').innerText().catch(()=>''));throw e}
   finally{await page.close()}
 })
}finally{await browser.close()}
