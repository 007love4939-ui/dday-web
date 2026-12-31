import assert from 'node:assert/strict'
import {chromium,withServer,watch,shot,save} from './fixture.mjs'
const base=process.argv.includes('--render')?'https://dday-web.onrender.com':null
const browser=await chromium()
const results={checks:[],images:[]}
function check(s){console.log(s);results.checks.push(s)}
async function test(url){
 const home=async(width,height,init,ua)=>{
   const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000,deviceScaleFactor:1,...(ua?{userAgent:ua}:{})})
   const issues=await watch(p)
   p.setDefaultTimeout(30000)
   if(init)await p.addInitScript(init)
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:55000})
   await p.waitForSelector('#start')
   assert.match(await p.title(),/V33$/)
   return {p,issues}
 }
 const {p,issues}=await home(1366,768)
 await p.waitForSelector('#add33')
 await p.evaluate(async()=>{await navigator.serviceWorker.ready})
 const session=await p.context().newCDPSession(p)
 await session.send('Page.enable')
 const report=await session.send('Page.getAppManifest')
 assert.equal(report.url,url+'/manifest.webmanifest')
 assert.deepEqual(report.errors.filter(e=>e.critical),[])
 const m=JSON.parse(report.data)
 assert.equal(m.display,'standalone')
 assert.equal(m.name,'DDay Judgement')
 assert.equal(m.start_url,'/')
 const icons=await p.evaluate(async icons=>Promise.all(icons.map(async icon=>{
   const r=await fetch(icon.src)
   if(!r.ok||r.headers.get('content-type')!=='image/png')return false
   const im=await createImageBitmap(await r.blob())
   return im.width+'x'+im.height===icon.sizes
 })),m.icons)
 assert.ok(icons.every(Boolean))
 const errors=await session.send('Page.getInstallabilityErrors')
 console.log('Chrome installability',JSON.stringify(errors))
 assert.deepEqual(errors.installabilityErrors.filter(e=>!['in-incognito'].includes(e.errorId)),[])
 check('Manifest, icons and active service worker')
 const screen=async (page,slug)=>{
   await page.evaluate(()=>document.fonts.ready)
   results.images.push(await shot(page,'install33-'+(base?'live-':'')+slug))
 }
 const layout=async()=>{
   const e=await p.evaluate(()=>{
     const rect=s=>{const el=document.querySelector(s);if(!el)throw Error('missing '+s);return el.getBoundingClientRect()}
     const box=rect('#add33'),btn=rect('#add33 [data-add33]'),gear=rect('#options33'),tools=rect('#utility'),panel=rect('#panel')
     const hit=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
     const ok=r=>r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1
     const clickable=s=>{
       const r=rect(s)
       return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest(s)!=null
     }
     return [ok(box),ok(btn),ok(gear),!hit(box,tools),!hit(box,panel),document.querySelector('#home').scrollWidth<=innerWidth+1,
       clickable('#later33'),clickable('#add33 [data-add33]'),clickable('#options33'),Math.round(panel.bottom-innerHeight)]
   })
   console.log(p.viewportSize(),e.join(','))
   if(!e.slice(0,9).every(Boolean))await screen(p,'issue'+p.viewportSize().width)
   assert.ok(e.slice(0,9).every(Boolean),'installation controls overlap or overflow')
 }
 await screen(p,'desktop')
 await layout()
 for(const [width,height,name] of [[390,844,'phone'],[844,390,'landscape'],[320,568],[568,320],[1280,600],[980,700],[1024,768],[1110,720],[360,740],[412,915],[800,360],[667,375],[1180,820],[1366,768]]){
   await p.setViewportSize({width,height})
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
   await layout()
   if(name)await screen(p,name)
 }
 await p.click('#later33')
 assert.ok(await p.locator('#add33').isHidden())
 await p.click('#options33')
 await p.waitForSelector('#modal.options33 .install33')
 await screen(p,'options')
 await p.click('#close')
 await p.reload({waitUntil:'domcontentloaded'})
 await p.waitForSelector('#add33')
 check('Invitation visible on open, dismissed, accessible in options, shown on reload')
 await p.evaluate(()=>{
   window.used33=0
   const ev=new Event('beforeinstallprompt',{cancelable:true})
   ev.prompt=async()=>{window.used33++;return {outcome:'dismissed'}}
   window.dispatchEvent(ev)
   if(!ev.defaultPrevented)throw Error('prompt was not deferred')
 })
 await p.click('#add33 [data-add33]')
 assert.equal(await p.evaluate(()=>window.used33),1)
 await p.click('#options33')
 await p.click('#modal .install33')
 await p.waitForSelector('#modal.install33 .guide33')
 await p.click('#close')
 await p.waitForSelector('#modal.options33')
 await p.evaluate(()=>{
   const ev=new Event('beforeinstallprompt',{cancelable:true})
   ev.prompt=async()=>{window.used33++;window.dispatchEvent(new Event('appinstalled'));return {outcome:'accepted'}}
   window.dispatchEvent(ev)
 })
 await p.click('#modal .install33')
 await p.waitForSelector('#modal .install33:disabled')
 assert.equal(await p.evaluate(()=>window.used33),2)
 assert.ok(await p.locator('#add33').isHidden())
 assert.deepEqual(issues,[])
 await p.close()
 check('Simulated accept, cancel, fallback, appinstalled')
 const ios=await home(390,844,()=>window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();e.stopImmediatePropagation()}),'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
 await ios.p.tap('#add33 [data-add33]')
 assert.match(await ios.p.innerText('#modal'),/Safari/)
 await screen(ios.p,'ios')
 await ios.p.keyboard.press('Escape')
 await ios.p.waitForSelector('#modal.options33')
 await ios.p.click('#close')
 assert.deepEqual(ios.issues,[])
 await ios.p.close()
 const app=await home(844,390,()=>Object.defineProperty(navigator,'standalone',{value:true}))
 assert.ok(await app.p.locator('#add33').isHidden())
 await app.p.click('#options33')
 assert.ok(await app.p.locator('#modal .install33').isDisabled())
 await app.p.close()
 check('Simulated iPhone instructions and standalone suppression')
 if(!base){
   const android=await home(393,851,()=>window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();e.stopImmediatePropagation()}),'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36')
   await android.p.tap('#later33')
   await android.p.tap('#options33')
   await android.p.tap('#modal .install33')
   assert.match(await android.p.innerText('#modal'),/Thêm vào màn hình chính/)
   await android.p.goto(url+'/?mode=lan')
   await android.p.waitForSelector('#lan[aria-pressed="true"]')
   assert.ok(await android.p.locator('#add33').isHidden())
   await android.p.close()
   check('Android instructions and LAN launch suppression')
   const q=await home(844,390,()=>{
     localStorage.setItem('dday24:settings',JSON.stringify({quality:'low'}))
     window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();e.stopImmediatePropagation()})
   })
   await q.p.click('[data-size="1"]')
   await q.p.click('#start')
   await q.p.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#timer')?.textContent!=='00:00'&&document.querySelector('#menu'),null,{timeout:95000})
   await q.p.click('#menu')
   await q.p.waitForSelector('#modal.pause .install33')
   await screen(q.p,'match')
   await q.p.tap('#modal.pause .install33')
   await q.p.waitForSelector('#modal.install33 .guide33')
   await q.p.tap('#close')
   await q.p.tap('#resume')
   await q.p.waitForSelector('#veil',{state:'hidden'})
   assert.deepEqual(q.issues,[])
   await q.p.close()
   check('Match options, installation help and resume')
 }
 await save('install33'+(base?'-live':''),results)
}
try{if(base)await test(base);else await withServer(({url})=>test(url))}
finally{await browser.close()}
