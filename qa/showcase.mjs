// UI isolation using game files, original CSS and an in-memory room state.
// No live match, account or running LAN server is needed for this fixture.
import {chromium,watch} from './fixture.mjs'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,sep,extname} from 'node:path'
const browser=await chromium()
const report=[]
const base=resolve('public')
const mime={'.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'}
const markup=`<!DOCTYPE html><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="showcase.css">
<main id="home"></main><div id="veil"><section id="modal"></section></div>`
try{
 const sizes=[[568,320,1],[720,540,0],[320,568,1],[1366,768,0],[915,412,1],[390,844,0]]
 for(const [width,height,team] of sizes){
   const mobile=width<1000
   const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
   const issues=await watch(page)
   page.setDefaultTimeout(90000)
   await page.route('http://localhost/**',async route=>{
     const relative=decodeURIComponent(new URL(route.request().url()).pathname.slice(1))
     if(!relative)return route.fulfill({body:markup,contentType:'text/html'})
     const file=resolve(base,relative)
     assert(file.startsWith(base+sep))
     const bytes=await readFile(file)
     return route.fulfill({body:bytes,contentType:mime[extname(file)]||'application/octet-stream'})
   })
   await page.goto('http://localhost/')
   await page.evaluate(async(team)=>{
     const {HEROES}=await import('./data.js')
     const {prepareHeroes}=await import('./abilities.js')
     prepareHeroes(HEROES)
     const {openPicker,openResults,disposeShowcase}=await import('./showcase.js')
     const {iconBtn}=await import('./ui.js')
     const modal=(kind,title,html)=>{
       const el=document.querySelector('#modal')
       el.className='panel '+kind
       el.innerHTML='<div class="modalHead"><h2>'+title+'</h2>'+(kind==='result'?'':iconBtn('close','close','Đóng'))+'</div><div class="scroll">'+html+'</div>'
     }
     const pool=HEROES.filter(d=>d.team===team)
     const chooseHero=id=>window.chosen=id
     window.picker=()=>openPicker({team,pick:pool[0].id,taken:new Set([pool[7].id]),modal,chooseHero})
     window.summarize=()=>{
       const units=Array.from({length:10},(_,i)=>{
         const hero=HEROES[i<5?i:39+i-5]
         return {slot:i,team:hero.team,kind:'hero',name:['Liên minh','Thợ săn đêm','Bot rừng','Xạ thủ','Thống soái','Phù thủy','Phá trụ','Đá lửa','Hoa tuyết','Kỵ sĩ'][i],
           level:32+i,code:hero.id,damageDone:(i*13779)%43568,healingDone:(i*1232)%4889,kills:i,deaths:9-i,assists:2*i%5,earned:11900+i*520,farm:45+i,towers:i%3}
       })
       openResults({state:{units,time:1933,wave:78,winner:1,score:[10,35]},slot:team*5,modal})
     }
     window.clean=disposeShowcase
     window.picker()
   },team)
   const click=sel=>mobile?page.locator(sel).first().tap():page.locator(sel).first().click()
   const ready=async()=>{
     await page.waitForSelector('#sc-stage[data-status=ready],#sc-stage[data-status=portrait]',{state:'attached'})
     assert.equal(await page.locator('#sc-stage').getAttribute('data-status'),'ready',JSON.stringify(issues))
     await page.waitForFunction(()=>document.querySelector('#sc-face').hidden)
   }
   await ready()
   const overflow=async sel=>page.evaluate(sel=>sel.flatMap(id=>{
     const el=document.getElementById(id)
     const box=el.getBoundingClientRect()
     return box.width<5||box.height<5||box.right>innerWidth+1||box.bottom>innerHeight+1||box.left<0||box.top<0||el.scrollWidth>el.clientWidth+2?[[id,el.clientWidth,el.scrollWidth,box.height]]:[]
   }),sel)
   const err=await overflow(['sc-title','sc-picker','sc-grid','sc-stage','sc-pick','sc-attrs','sc-skills','sc-detail','modal'])
   const crowded=await page.locator('[data-hero]').first().evaluate(el=>el.scrollHeight>el.clientHeight+2)
   const screen='qa/showcase-'+width
   if([1366,915,390,568].includes(width))await page.screenshot({path:screen+'-picker.png'})
   assert.equal(await page.locator('[data-hero]:visible').count(),39)
   assert.equal(await page.locator('[data-hero]:disabled').count(),1)
   assert.equal(await page.locator('#sc-attrs span').count(),6)
   await click('#sc-spin')
   assert.equal(await page.locator('#sc-spin').getAttribute('aria-pressed'),'false')
   await click('#sc-inspect')
   await click('#sc-grid button:nth-child(2)')
   await ready()
   const code=await page.locator('#sc-grid button:nth-child(2)').getAttribute('data-hero')
   assert.equal(await page.locator('button.sc-hot').getAttribute('data-hero'),code)
   for(let i=0;i<4;i++)await click('[data-sc-skill="'+i+'"]')
   await click('#sc-pick')
   assert.equal(await page.evaluate(()=>window.chosen),code)
   await page.locator('#search').fill(team?'kelthuzad':'jaina')
   assert.equal(await page.locator('[data-hero]:visible').count(),1)
   await page.locator('#sc-filter').selectOption('tank')
   assert.equal(await page.locator('[data-hero]:visible').count(),0)
   assert(await page.locator('#sc-pick').isDisabled())
   await page.locator('#search').fill('')
   assert(await page.locator('[data-hero]:visible').count()>0)
   await page.evaluate(()=>window.summarize())
   assert.equal(await page.locator('.sc-row').count(),10)
   assert.equal(await page.locator('.sc-award b').textContent(),'Kỵ sĩ')
   assert.equal(await page.locator('h2').textContent(),team?'Chiến thắng':'Thất bại')
   const bounds=await overflow(['sc-results','exit','modal'])
   const table=await page.locator('.sc-ledger').evaluate(el=>el.scrollWidth-el.clientWidth)
   if([1366,915,390,568].includes(width))await page.screenshot({path:screen+'-results.png'})
   const entry={width,height,team,err,bounds,table,crowded,issues}
   console.log(entry)
   report.push(entry)
   await page.evaluate(()=>window.clean())
   await page.close()
 }
 await writeFile('qa/showcase-report.json',JSON.stringify(report,null,2))
 for(const item of report){
    assert.equal(item.crowded,false)
    assert.deepEqual(item.err,[])
    assert.deepEqual(item.bounds,[])
    assert.deepEqual(item.issues,[])
 }
} finally { await browser.close() }
