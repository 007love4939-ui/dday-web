import { createServer } from '../server.mjs'
import { chromium, watch, shot, save, connect } from './fixture.mjs'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const apps=[0,1].map(()=>createServer({port:0,host:'0.0.0.0',accountFile:false,discovery:true,mode:'lan'}))
let browser
const clients=[]
const result={screens:[],issues:[]}
try {
 const [a,b]=await Promise.all(apps.map(async app=>'http://127.0.0.1:'+(await app.listen()).port))
 browser=await chromium()
 async function open(url,width,height){
   const p=await browser.newPage({viewport:{width,height},hasTouch:true})
   result.issues.push(await watch(p))
   p.setDefaultTimeout(11000)
   await p.goto(url+'/?mode=lan')
   await p.locator('#status.connected').waitFor()
   return p
 }
 const host=await open(a,1280,720),guest=await open(b,1280,720)
 await host.fill('#name','Minh')
 await host.tap('#create')
 await host.locator('#home.lobby').waitFor()
 console.log('Host created')
 const probe=await connect(b)
 clients.push(probe)
 let msg
 for(let i=0;i<15;i++){
   probe.send('list',{lan:true})
   msg=await probe.take('list',m=>m.lanRooms!=null)
   if(msg.nearby?.some(r=>r.hostName==='Minh'))break
   await delay(500)
 }
 result.found=msg.nearby?.some(r=>r.hostName==='Minh')
 console.log('Discovery',msg.discovery,'Found',result.found)
 assert.equal(result.found,true,'Second server did not discover the first server via mDNS')
 const page=guest
 const btn=page.locator('.lanRoom').filter({hasText:'Phòng của Minh'}).first()
 await btn.waitFor()
 const extra=await connect(b)
 clients.push(extra)
 extra.send('create',{name:'Lan',mode:'lan',rules:'fast',size:3,team:0,password:'example'})
 await extra.take('room')
 await page.locator('.lanRoom').filter({hasText:'Phòng của Lan'}).first().waitFor()
 await page.fill('#name','Hải')
 for(const [w,h,suffix] of [[1280,720,'pc'],[390,844,'portrait'],[844,390,'phone'],[360,640,'small'],[667,375,'short']]){
   await page.setViewportSize({width:w,height:h})
   await page.evaluate(()=>document.fonts.ready)
   result.screens.push(await shot(page,'lan19-'+suffix))
   const dimensions=await page.evaluate(()=>{
     const list=document.querySelector('#rooms'),home=document.querySelector('#home')
     return [list.scrollWidth-list.clientWidth,home.scrollWidth-home.clientWidth]
   })
   assert.deepEqual(dimensions,[0,0])
   console.log(suffix,dimensions)
 }
 await page.setViewportSize({width:844,height:390})
 await btn.tap()
 await page.locator('#home.lobby').waitFor()
 assert((await page.locator('#home.lobby').innerText()).includes('Minh'))
 await host.locator('#home.lobby').getByText('Hải',{exact:true}).first().waitFor()
 console.log('One tap joined host')
 await page.tap('#leave')
 await page.locator('#status.connected').waitFor()
 await page.locator('.lanRoom').filter({hasText:'Phòng của Lan'}).first().tap()
 await page.fill('#lanKey','example')
 await page.tap('#lanUnlock button')
 await page.locator('#home.lobby').waitFor()
 console.log('Back to local menu, locked room joined')
 await page.tap('#leave')
 await page.locator('#status.connected').waitFor()
 await host.tap('#leave')
 await btn.waitFor({state:'detached'})
 assert.deepEqual(result.issues.flat(),[])
 await save('lan19-quick',result)
 console.log('PASS; found via multicast',result.found)
} catch(e){
 console.error(e)
 if(browser)for(const [i,c] of browser.contexts().entries()){
  const p=c.pages()[0]
  if(p){console.log(i,(await p.locator('body').innerText()).slice(0,440));await shot(p,'lan19-error-'+i).catch(()=>{})}
 }
 process.exitCode=1
} finally {
 for(const c of clients)c.close()
 await browser?.close()
 await Promise.all(apps.map(app=>app.close()))
}
