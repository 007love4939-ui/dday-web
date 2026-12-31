import {withServer,chromium,watch,shot,save,connect} from './fixture.mjs'
import assert from 'node:assert/strict'

const report={screens:[],modes:[],issues:[]}
const collect=async(page,name)=>report.screens.push(await shot(page,name))
const visibleModel=async p=>{
 await p.waitForFunction(()=>{
   const canvas=document.querySelector('#sc-stage[data-status="ready"] #sc-scene')
   return canvas&&canvas.style.opacity==='1'&&canvas.width>50&&document.querySelector('#sc-face').hidden
 })
 await p.evaluate(()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f))))
}
const selected=async(p,hero)=>p.locator('[data-p29-hero="'+hero+'"]').click()
const stage=async(p,phase)=>p.locator('#pick29[data-phase="'+phase+'"]').waitFor({timeout:17000})
const layouts=async(p,name)=>{
 const result=await p.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect()
   const b=rect('#p29-commit'),g=rect('#p29-grid'),img=rect('.p29-live'),sk=rect('#p29-skills'),ll=rect('.p29-team-pane')
   return {w:innerWidth,h:innerHeight,button:[b.left,b.top,b.right,b.bottom],grid:[g.width,g.height],stage:[img.width,img.height],skillsEnd:sk.bottom,teamEnd:ll.bottom}
 })
 console.log(name,result)
 assert(result.button[0]>=0&&result.button[2]<=result.w+1&&result.button[3]<=result.h+1)
 assert(result.grid[0]>150&&result.grid[1]>100&&result.stage[0]>70&&result.stage[1]>65)
 await collect(p,name)
}
async function open(p,url,mode,team,pickMode){
 await p.goto(url)
 await p.locator('#'+mode).click()
 await p.locator('#status.connected').waitFor()
 if(mode==='lan')await p.locator('#lanOptions').click()
 await p.locator('[data-size="5"]').click()
 await p.locator('[data-team="'+team+'"]').click()
 await p.selectOption('#pickMode',pickMode)
 await p.fill('#name','Minh Khang')
 if(mode==='lan')await p.locator('#lanApply').click()
 await p.locator('#create').click()
 await p.locator('#home.lobby').waitFor()
 assert.equal(await p.locator('.seat img').count(),0)
 return p.evaluate(()=>JSON.parse(localStorage.getItem('dday24:session')).code)
}
async function play(browser,url,mode,team,pickMode){
 const phone=mode==='lan'
 const p=await browser.newPage({viewport:phone?{width:860,height:390}:{width:1440,height:810},hasTouch:phone,isMobile:phone})
 const issues=await watch(p)
 let peer,rival
 try{
   const code=await open(p,url,mode,team,pickMode)
   peer=await connect(url)
   peer.send('join',{code,team,mode,name:'Đồng minh'})
   await peer.take('session')
   peer.send('change',{ready:true})
   await peer.take('room',m=>m.room.slots.some(s=>s.ready&&s.name==='Đồng minh'))
   rival=await connect(url)
   rival.send('join',{code,team:1-team,mode,name:'Đối thủ'})
   await rival.take('session')
   rival.send('change',{ready:true})
   await rival.take('room',m=>m.room.slots.some(s=>s.ready&&s.name==='Đối thủ'))
   await p.locator('#start').click()
   if(pickMode==='draft'){
     await stage(p,'ban')
     await p.locator('#sc-stage[data-status="ready"]').waitFor({timeout:13000})
     await visibleModel(p)
     await collect(p,'ban29')
     await selected(p,'Uear')
     await p.locator('#p29-commit').click()
     await rival.take('room',m=>m.room.bans.includes('Uear'))
     rival.send('ban',{hero:'Hblm'})
   }
   if(pickMode==='random'){
     await stage(p,'reveal')
     assert.equal(await p.locator('#p29-versus .p29-avatar img').count(),10)
     await collect(p,'random29')
     await stage(p,'loading')
     assert.equal(await p.locator('#timer').textContent(),'00:00')
   }else{
     await stage(p,'pick')
     assert.equal(await p.locator('[data-p29-hero]').count(),39)
     if(pickMode==='draft')assert.equal(await p.locator('[data-p29-hero="Hblm"]').isDisabled(),true)
     await p.selectOption('#p29-role','mage')
     assert((await p.locator('[data-p29-hero]:visible').count())<39)
     await p.selectOption('#p29-role','')
     await p.fill('#p29-search','khong ket qua 000')
     assert.equal(await p.locator('[data-p29-hero]:visible').count(),0)
     await p.fill('#p29-search',team?'arthas':'muradin')
     const choice=team?'Uear':'Hmkg'
     await selected(p,choice)
     await p.fill('#p29-search','')
     await peer.take('room',m=>m.room.slots.some(s=>s.hero===choice))
     await p.locator('#sc-stage[data-status="ready"]').waitFor({timeout:15000})
     await visibleModel(p)
     if(!phone){
       await p.keyboard.press('q')
       assert(await p.locator('#p29-spell').isHidden())
       await p.fill('#p29-search','')
       await p.locator('#p29-search').blur()
       await p.keyboard.press('q')
     }
     else await p.locator('[data-p29-skill="0"]').tap()
     await p.locator('#p29-spell').waitFor()
     assert(!/undefined/.test(await p.locator('#p29-spell').textContent()))
     if(!phone)await collect(p,'online-spell29')
     await p.locator('#p29-spell').click()
     await p.fill('#p29-message','Mình đi đường giữa nhé!')
     await p.locator('#p29-message').press('Enter')
     const msg=await peer.take('chat')
     assert.equal(msg.channel,'team')
     await p.locator('#p29-message').blur()
     assert(!rival.clear().some(m=>m.type==='chat'||m.room?.slots.some(s=>s.hero===choice)))
     const other=team?'Udre':'Hamg'
     peer.send('pick',{hero:other,lock:true})
     await p.locator('[data-p29-hero="'+other+'"]:disabled').waitFor()
     await visibleModel(p)
     await p.waitForFunction(()=>document.querySelector('#p29-log p')&&document.querySelector('#p29-log').getBoundingClientRect().top>=document.querySelector('.p29-main').getBoundingClientRect().bottom-1)
     await p.waitForTimeout(1650)
     await layouts(p,mode+'-pick29')
     if(phone){
       await p.setViewportSize({width:390,height:844})
       await p.waitForTimeout(300)
       await layouts(p,'lan-portrait29')
       await p.setViewportSize({width:667,height:375})
       await p.waitForTimeout(300)
       await layouts(p,'lan-small29')
     }else{
       const remaining=Number(await p.locator('#p29-time').textContent())
       await p.reload()
       await p.locator('#rejoin').click()
       await stage(p,'pick')
       assert.equal(await p.locator('.p29-active').getAttribute('data-p29-hero'),choice)
       assert(Number(await p.locator('#p29-time').textContent())<=remaining)
       await p.locator('#p29-leave').click()
       await p.locator('#p29-stay').click()
       await stage(p,'pick')
     }
     await p.locator('#p29-commit').click()
     await p.locator('#p29-commit:disabled').waitFor()
     assert.equal(await p.locator('#p29-random').isDisabled(),true)
     rival.send('pick',{hero:team?'Hmkg':'Udre',lock:true})
     await stage(p,'loading')
     await collect(p,mode+'-teams29')
   }
   assert.deepEqual(issues,[])
   report.modes.push({mode,pickMode,pass:true})
 }catch(e){
   console.log((await p.locator('body').innerText()).slice(-630))
   await collect(p,mode+'-failed29').catch(()=>{})
   console.error(e)
   report.modes.push({mode,pickMode,pass:false,error:e.message})
 }finally{
   report.issues.push(...issues)
   await p.close()
   peer?.close();rival?.close()
   await save('pick29',report)
 }
}
await withServer(async({url})=>{
 const b=await chromium()
 try{
  for(const id of process.argv.length>2?process.argv.slice(2):['draft','free','random']){
    await play(b,url,id==='free'?'lan':'online',id==='free'?1:0,id)
  }
 }finally{await b.close()}
})
console.log(JSON.stringify(report))
assert(report.modes.every(x=>x.pass))
