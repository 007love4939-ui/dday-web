import {withServer,chromium,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
process.env.VOICE_STUN_URL=''
const browser=await chromium(['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--mute-audio'])
const results={checks:[],images:[]}
const check=name=>{results.checks.push(name);console.log(name)}
const probe=()=>{
 localStorage.setItem('dday24:settings',JSON.stringify({quality:'low'}))
 const Native=window.RTCPeerConnection
 window.calls=[]
 window.inputs=[]
 window.RTCPeerConnection=class extends Native{
   constructor(...args){super(...args);window.calls.push(this)}
 }
 const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
 navigator.mediaDevices.getUserMedia=async c=>{
   if(window.deny)throw new DOMException('mic','NotAllowedError')
   const s=await gum(c)
   window.inputs.push(s.getAudioTracks()[0])
   if(window.delayMic)await new Promise(r=>setTimeout(r,450))
   return s
 }
}
const joined=async(p,n=1)=>p.waitForFunction(count=>window.calls.filter(pc=>pc.connectionState==='connected').length===count,n,{timeout:20000})
const audio=async p=>{
 await p.waitForFunction(async()=>{
   for(const pc of window.calls){
     if(pc.connectionState!=='connected')continue
     for(const r of (await pc.getStats()).values())if(r.type==='inbound-rtp'&&r.kind==='audio'&&r.packetsReceived>15&&r.totalAudioEnergy>0)return true
   }
   return false
 },null,{timeout:12000})
}
const stopped=p=>p.waitForFunction(()=>inputs.length&&inputs.every(t=>t.readyState==='ended'))
async function page(url,name,team,code,phone=false){
 const p=await browser.newPage({viewport:phone?{width:844,height:390}:{width:860,height:460},isMobile:phone,hasTouch:phone})
 p.issues=await watch(p)
 p.on('websocket',ws=>ws.on('close',()=>console.log(name,'socket closed')))
 p.on('pageerror',e=>console.error('Browser',e.message))
 await p.addInitScript(probe)
 await p.goto(url)
 await p.click('#online')
 await p.waitForSelector('#status.connected')
 if(!code)await p.click('[data-size="5"]')
 await p.click('[data-team="'+team+'"]')
 await p.fill('#name',name)
 if(code)await p.fill('#code',code)
 await p.click(code?'#join':'#create')
 await p.waitForSelector('#home.lobby #v32-mic')
 assert.equal(await p.locator('#v32-mic').getAttribute('aria-pressed'),'false')
 return p
}
async function run({url}){
 let a,b,c
 try{
   a=await page(url,'Bình',0)
   const code=await a.evaluate(()=>JSON.parse(localStorage.getItem('dday24:session')).code)
   b=await page(url,'Lan',0,code,true)
   c=await page(url,'Minh',1,code)
   await c.click('#v32-ear')
   await b.tap('#v32-ear')
   await a.click('#v32-ear')
   await Promise.all([joined(a),joined(b)])
   assert.equal(await c.evaluate(()=>calls.length),0)
   for(const p of [a,b,c])assert.equal(await p.evaluate(()=>inputs.length),0)
   check('Listen only without capture · no opponent connection')
   await b.tap('#v32-ear')
   assert.equal(await b.locator('#v32-ear').getAttribute('aria-pressed'),'false')
   await b.tap('#v32-ear')
   await a.keyboard.down('v')
   await audio(b)
   await b.waitForSelector('#v32-ear.speaking')
   await a.keyboard.up('v')
   await stopped(a)
   check('V pressed · nonzero decoded audio received · V released and device stopped')
   const xy=await b.locator('#v32-mic').boundingBox()
   await b.mouse.move(xy.x+12,xy.y+12)
   await b.mouse.down()
   await b.waitForSelector('#v32-mic[aria-pressed="true"]')
   await b.waitForTimeout(410)
   await b.mouse.up()
   await stopped(b)
   check('Hold mic button and release · capture stopped')
   await b.tap('#v32-mic')
   await audio(a)
   await a.click('#v32-panel')
   const mute=a.locator('#v32-people button')
   await mute.click()
   assert.equal(await mute.textContent(),'Mở tiếng')
   await a.waitForSelector('#v32-ear.speaking',{state:'detached'})
   await mute.click()
   await a.waitForSelector('#v32-ear.speaking')
   await a.selectOption('#v32-key','G')
   await a.locator('#v32-settings input').fill('45')
   await a.keyboard.press('Escape')
   await a.keyboard.down('g')
   await a.waitForSelector('#v32-mic[aria-pressed="true"]')
   await a.keyboard.up('g')
   await stopped(a)
   check('Touch mic · return audio · teammate mute and restore · shortcut · volume')
   await b.tap('#v32-panel')
   await b.locator('#v32-leave').waitFor({state:'visible'})
   results.images.push(await shot(b,'voice32-settings'))
   await b.tap('#v32-close')
   await b.tap('#v32-mic')
   await stopped(b)
   await a.evaluate(()=>{window.delayMic=true})
   await a.keyboard.press('g')
   await a.waitForFunction(()=>inputs.length>=3&&inputs.every(t=>t.readyState==='ended'))
   await a.evaluate(()=>{window.deny=true})
   await a.click('#v32-mic')
   await a.waitForFunction(()=>document.querySelector('#v32-status').textContent.includes('quyền'))
   await a.evaluate(()=>{window.deny=window.delayMic=false})
   check('Late permission response safely discarded · refusal reported')
   await b.click('#ready')
   await c.click('#leave')
   await c.waitForSelector('#voice32',{state:'detached'})
   await c.close();c=null
   check('Enemy leaves lobby before resource-intensive battle load')
   const beforePick=await b.locator('#v32-mic').boundingBox()
   await b.mouse.move(beforePick.x+10,beforePick.y+10)
   await b.mouse.down()
   await b.waitForSelector('#v32-mic[aria-pressed="true"]')
   await a.click('#start')
   for(const p of [a,b])await p.waitForSelector('#pick29 #v32-mic')
   await stopped(b)
   await b.mouse.up()
   check('A held mic is released on transition to selection')
   await a.fill('#p29-message','g')
   await a.locator('#p29-message').press('g')
   assert.equal(await a.evaluate(()=>inputs.length),3)
   await b.tap('#v32-mic')
   await a.waitForSelector('#v32-ear.speaking')
   results.images.push(await shot(b,'voice32-pick'))
   check('Selection · voice retained · text entry ignores shortcut')
   for(const [p,id] of [[a,'Hmkg'],[b,'Hamg']]){
     await p.locator('[data-p29-hero="'+id+'"]').click()
     await p.click('#p29-commit')
   }
   await Promise.all([a,b].map(p=>p.waitForSelector('#hud:not([inert]) #v32-mic',{timeout:99000})))
   await a.waitForSelector('#v32-ear.speaking')
   await a.waitForFunction(()=>document.getElementById('timer').textContent!=='00:00'&&document.querySelector('#loading').hidden,null,{timeout:60000})
   assert.equal(await a.evaluate(()=>calls.length),1)
   results.images.push(await shot(b,'voice32-battle'))
   results.images.push(await shot(a,'voice32-hearing'))
   check('5v5 game · same active voice call')
   await b.tap('#v32-panel')
   await b.locator('#v32-leave').scrollIntoViewIfNeeded();await b.tap('#v32-leave')
   await stopped(b)
   await a.waitForFunction(()=>calls.every(pc=>pc.connectionState==='closed'))
   await b.tap('#v32-mic')
   await joined(b)
   await a.waitForSelector('#v32-ear.speaking')
   await b.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))
   await stopped(b)
   await a.waitForFunction(()=>calls.every(pc=>pc.connectionState==='closed'))
   check('Leave voice · join again · page hide releases devices and peer connections')
   for(const p of [a,b])assert.deepEqual(p.issues,[])
   await save('voice32',results)
 }catch(e){
   for(const p of [a,b,c].filter(Boolean))console.error(await p.evaluate(()=>({
     status:document.querySelector('#v32-status')?.textContent,toast:document.querySelector('#toast')?.textContent,
     phase:document.querySelector('#pick29')?.dataset.phase,bar:document.querySelector('#voice32')?.parentNode.className,
     input:inputs.map(t=>t.readyState),pcs:calls.map(c=>[c.connectionState,c.iceConnectionState,c.signalingState,c.localDescription?.sdp.length])
   })),p.issues)
   throw e
 }finally{for(const p of [a,b,c].filter(Boolean))await p.close()}
}
try{await withServer(run)}finally{await browser.close()}
