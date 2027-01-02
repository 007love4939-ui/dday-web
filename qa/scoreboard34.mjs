import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
import {createGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'
const live=process.argv.includes('--render')
const prefix=live?'board34-live-':'board34-'
const browser=await chromium()
const names=['Hoàng Vũ','Sơn Lâm','Ánh Dương','Nguyệt','Vân Anh','Tia Chớp','Bóng Đêm','Hắc Long','Mộng','Đất']
const slots=names.map((name,id)=>({name,team:id<5?0:1,id,hero:HEROES.filter(h=>h.team===(id<5?0:1))[id%5].id}))
const s=createGame({size:5,rules:'custom',settings:{level:16,gold:1400},seed:113,slots,fog:false})
s.settings.speed=2
const heroes=s.units.filter(h=>h.kind==='hero')
const goods=['hslv','I02A','I01S','I000','IC13','wswd','I01B','I014','ankh','spsh','lgdh','crys']
for(const [i,h] of heroes.entries()){
 h.items=goods.slice(i%7,i%7+6-i%3)
 h.kills=i%4
 h.deaths=(i+1)%3
 h.gold+=81*i
 s.score[h.team]+=h.kills
}
async function check(url){
 const page=await browser.newPage({viewport:{width:1366,height:860},hasTouch:true,deviceScaleFactor:1})
 const issues=await watch(page)
 page.setDefaultTimeout(45000)
 const report=[]
 const click=selector=>page.locator(selector).first().click()
 const snap=async name=>{await page.evaluate(()=>document.fonts.ready);report.push(await shot(page,prefix+name))}
 try{
  await page.addInitScript(({state})=>{
    localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
    localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low',custom:{gold:650,level:1,cooldown:1,speed:2,waveInterval:20}}))
  },{state:s})
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  await page.waitForSelector('#start')
  assert.match(await page.title(),/V39$/)
  await click('[data-rules="custom"]')
  assert.equal(await page.locator('[data-custom]').count(),4)
  assert.equal(await page.locator('[data-custom="speed"]').count(),0)
  await page.waitForSelector('#resume')
  await click('#resume')
  await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#timer')&&document.querySelector('#timer').textContent!=='00:00',null,{timeout:110000})
  assert.equal(await page.locator('#speed').count(),0)
  await click('#menu')
  await click('#save')
  const speed=await page.evaluate(()=>JSON.parse(localStorage.getItem('dday24:solo')).state.settings.speed)
  assert.equal(speed,1)
  await page.keyboard.press('Escape')
  await page.keyboard.down('Tab')
  await page.waitForSelector('#board')
  assert.equal(await page.locator('#board .rankRow').count(),10)
  assert.equal(await page.locator('#board .gear34').count(),60)
  await page.keyboard.up('Tab')
  await page.locator('#board').waitFor({state:'hidden'})
  await click('#scores')
  const cell=(id,index)=>'[data-hero34="'+id+'"][data-index34="'+index+'"]'
  await click(cell(1,0))
  assert.match(await page.innerText('.detail34'),/giáp/)
  await click(cell(5,0))
  assert.match(await page.innerText('.detail34'),/trinh sát/)
  await click('#clear34')
  assert.ok(await page.locator('.detail34').isHidden())
  await page.evaluate(()=>{document.querySelector('.teams34').scrollTop=0})
  const unfit=async()=>page.evaluate(()=>[...document.querySelectorAll('#board,.teams34,.rankRow,.gear34,.detail34,.items34')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className))
  for(const [width,height,name] of [[1366,860,'desktop'],[844,390,'landscape'],[390,844,'phone'],[320,568],[568,320],[667,375],[740,360],[600,410],[1110,720]]){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   const bad=await unfit()
   if(bad.length){await snap('issue-'+width);console.log(width,bad)}
   assert.deepEqual(bad,[])
   await page.tap(cell(0,3))
   await page.waitForSelector('.detail34:not([hidden])')
   assert.match(await page.innerText('.detail34'),/Kích hoạt/)
   if(name)await snap(name)
   await page.tap('#clear34')
   await page.tap(cell(9,1))
   await page.waitForSelector('.detail34:not([hidden])')
   const visible=await page.evaluate(()=>{
     const item=document.querySelector('#board [aria-pressed="true"]'),r=item.getBoundingClientRect()
     return item.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   })
   if(!visible)await snap('covered-'+width)
   assert.ok(visible,'selected item covered '+width)
   await page.tap('#clear34')
   await page.evaluate(()=>{document.querySelector('.teams34').scrollTop=0})
   console.log(width+'x'+height+' OK')
  }
  await page.tap('#close')
  await page.waitForSelector('#veil',{state:'hidden'})
  assert.deepEqual(issues,[])
  await save(prefix+'results',{version:37,images:report,speed,issues})
 }catch(e){await snap('failed').catch(()=>{});console.log(issues);throw e}
 finally{await page.close()}
}
try{if(live)await check('https://dday-web.onrender.com/');else await withServer(({url})=>check(url))}
finally{await browser.close()}
