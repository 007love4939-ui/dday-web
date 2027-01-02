import {chromium,watch,shot,save} from './fixture.mjs'
import {createServer} from '../server.mjs'
import {createGame} from '../public/sim.js'
import assert from 'node:assert/strict'
const browser=await chromium()
const s=createGame({rules:'custom',settings:{level:10},size:1,seed:17,fog:true,slots:[{id:0,hero:'Hmkg',team:0,name:'Sơn Hà'},{id:5,hero:'Uear',team:1}]})
s.nextWave=300
s.nextRegular=300
const h=s.units.find(u=>u.slot===0)
Object.assign(h,{x:-4110,y:-1960,hp:Math.round(h.maxHp*.63)})
const live=process.argv.includes('--render')
const prefix=live?'auto35-live-':'auto35-'
async function check(url){
 const page=await browser.newPage({viewport:{width:1100,height:690},hasTouch:true,deviceScaleFactor:1})
 const issues=await watch(page),pictures=[]
 page.setDefaultTimeout(85000)
 const snap=async n=>pictures.push(await shot(page,prefix+n))
 const on=(id,active=true)=>page.waitForSelector('#'+id+'[aria-pressed="'+active+'"]')
 const tap=key=>page.locator('#'+key).first().tap()
 const hold=async()=>{
   const r=await page.locator('#auto').boundingBox()
   await page.mouse.move(r.x+r.width*.5,r.y+r.height*.5)
   await page.mouse.down()
   await page.waitForSelector('#enable35',{timeout:10000})
   await page.mouse.up()
 }
 try{
  await page.addInitScript(state=>{
    localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
    localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low'}))
  },s)
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#start')
  assert.match(await page.title(),/V39$/)
  await tap('resume')
  await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#timer')?.textContent!=='00:00'&&document.querySelector('#auto'),null,{timeout:110000})
  await page.keyboard.press('f')
  await on('auto')
  await snap('attack')
  await page.keyboard.press('h')
  await on('heal35')
  await on('auto',false)
  await snap('heal')
  await page.keyboard.press('x')
  await on('heal35',false)
  await hold()
  assert.equal(await page.locator('#enable35').isChecked(),false)
  assert.equal(await page.locator('#limit35').inputValue(),'30')
  await tap('enable35')
  await page.locator('#limit35').fill('75')
  await snap('options')
  await tap('apply35')
  await on('auto',false)
  await tap('auto')
  await page.waitForSelector('#auto.smart35')
  await on('heal35')
  await page.waitForFunction(()=>/95%/.test(document.querySelector('#statusBar').textContent),null,{timeout:110000})
  await snap('return')
  await page.waitForSelector('#auto[aria-pressed="true"]',{timeout:210000})
  await on('heal35',false)
  await tap('stop')
  await on('auto',false)
  await tap('menu')
  await tap('autoSettings35')
  assert.equal(await page.locator('#limit35').inputValue(),'75')
  await tap('enable35')
  await tap('apply35')
  await page.waitForSelector('#auto:not(.smart35)')
  for(const [width,height,name] of [[844,390,'landscape'],[390,844,'phone'],[320,568],[568,320],[667,375],[740,360],[1366,768]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const bad=await page.evaluate(()=>{
     const hits=[]
     for(const id of ['auto','heal35','stop','learnOpen']){
       const b=document.getElementById(id),r=b.getBoundingClientRect()
       // The book has an intentional overhanging skill-point badge.
       if(r.width<25||r.left<0||r.right>innerWidth||r.bottom>innerHeight||(id!=='learnOpen'&&b.scrollWidth>b.clientWidth+2))hits.push([id,r.toJSON(),b.scrollWidth,b.clientWidth])
       for(const dx of [.2,.5,.8])for(const dy of [.2,.5,.8]){
         const el=document.elementFromPoint(r.left+dx*r.width,r.top+dy*r.height)
         if(!b.contains(el))hits.push([id,el?.id,el?.className])
       }
     }
     return hits
    })
    if(bad.length)console.log(width,JSON.stringify(bad))
    assert.deepEqual(bad,[])
    await tap('auto')
    await on('auto')
    if(name)await snap(name)
    await tap('heal35')
    await on('heal35')
    await tap('heal35')
    await on('heal35',false)
    console.log(width+'x'+height+' OK')
  }
  assert.deepEqual(issues,[])
  await save(prefix+'results',{version:37,pictures,issues})
 }catch(e){console.log(issues);await snap('failed').catch(()=>{});throw e}
 finally{await page.close()}
}
const server=live?null:createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
try{
 const url=server?'http://127.0.0.1:'+(await server.listen()).port:'https://dday-web.onrender.com/'
 await check(url)
}finally{
 await browser.close()
 if(server)await server.close()
}
