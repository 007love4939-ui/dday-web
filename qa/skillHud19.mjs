import assert from 'node:assert/strict'
import { chromium, watch, withServer, shot, save } from './fixture.mjs'

process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
const evidence=[]
async function exercise(url,touch){
 const name=touch?'mobile':'desktop'
 const size=touch?{width:844,height:390}:{width:1366,height:768}
 const page=await browser.newPage({viewport:size,hasTouch:touch,isMobile:touch})
 const errors=await watch(page)
 page.setDefaultTimeout(30000)
 const el=s=>page.locator(s)
 const tap=s=>touch?el(s).tap():el(s).click()
 const snap=tag=>shot(page,'skills-'+name+'-'+tag)
 const tooltip=el('#skillTip')
 const hide=()=>tooltip.waitFor({state:'hidden'})
 // Training awards experience while the HUD is open. Check every spent point
 // against the live level, including any earned during the screenshots.
 const checkPoints=(save,spent)=>assert.equal(save.points,save.level-spent)
 const session=await page.context().newCDPSession(page)
 const dispatch=(kind,point)=>session.send('Input.dispatchTouchEvent',{type:'touch'+kind,touchPoints:point?[{...point,id:0}]:[]})
 const center=async selector=>{
   const {x,y,width,height}=await el(selector).boundingBox()
   return {x:Math.round(x+width/2),y:Math.round(y+height/2)}
 }
 async function readSave(){
   await tap('#menu')
   await tap('#save')
   const result=await page.evaluate(()=>{
     const {slot,state}=JSON.parse(localStorage.getItem('dday24:solo'))
     const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
     return {ranks:h.skillLevels,stats:h.attributeRank,points:h.points,cd:h.cd,mp:h.mp,level:h.level,str:h.str,x:h.x}
   })
   await tap('#resume')
   return result
 }
 async function hold(selector,callback){
   const p=await center(selector)
   if(touch)await dispatch('Start',p)
   else{await page.mouse.move(p.x,p.y);await page.mouse.down()}
   await tooltip.waitFor()
   await callback()
   if(touch)await dispatch('End')
   else await page.mouse.up()
   await hide()
 }
 // Keep the first contact down through a cancelled upgrade, a purchase,
 // a quick cast and an aimed cast. Only end the named secondary contact.
 async function movingSkills(){
   await tap('#practice19');await tap('[data-practice="reset"]')
   const before=await readSave()
   const origin={...await center('#m19MoveZone'),id:0}
   const steer={...origin,x:origin.x+44}
   const up={...await center('#up0'),id:1}
   const cast={...await center('#skill0'),id:2}
   const bolt={...await center('#skill1'),id:3}
   const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints})
   const moving=async()=>assert.ok(await el('#m19Stick.active').isVisible(),'Lost joystick capture')
   const quick=async p=>Promise.all([touch('Start',steer,p),touch('End',p)])
   await touch('Start',origin)
   await touch('Move',steer)
   await moving()
   try{
     const away={...up,x:up.x-45}
     await touch('Start',steer,up)
     await touch('Move',steer,away)
     await touch('End',away)
     await moving()
     assert.equal(await el('#rank0 .lit').count(),0)
     await quick(up)
     await el('#rank0 .lit').waitFor({timeout:4000})
     await moving()
     // Use the targeted skill first, while the practice dummy is nearby.
     const aim={...bolt,x:bolt.x+48}
     await Promise.all([touch('Start',steer,bolt),touch('Move',steer,aim)])
     await el('#m19Cancel').waitFor({timeout:4000})
     await moving()
     await touch('End',aim)
     // Wait for the shared cast delay to pass before the next quick tap.
     await page.waitForFunction(()=>{
       const cd=Number(document.querySelector('#cd1').textContent)
       return cd>0&&cd<8
     },null,{timeout:10000})
     await moving()
     await quick(up)
     await el('#rank0 .lit').nth(1).waitFor({timeout:4000})
     await quick(cast)
     await page.waitForFunction(()=>Number(document.querySelector('#cd0').textContent)>0,null,{timeout:4000})
     await moving()
     await touch('Move',{...steer,y:steer.y-25})
     await page.waitForFunction(()=>document.querySelector('#m19Stick i').style.transform.includes('-'))
     await moving()
   }finally{await touch('End')}
   assert.equal(await el('#m19Stick.active').count(),0)
   const after=await readSave()
   assert.deepEqual(after.ranks,[2,2,0,1])
   checkPoints(after,6)
   assert.ok(after.x>before.x,'Hero should move while casting')
   console.log('Moving upgrade, tap and drag passed',before.x,after.x,after.ranks)
   return {before,after}
 }
 async function layout(width,height){
   await page.setViewportSize({width,height})
   const issues=await page.evaluate(()=>{
     const controls=[...document.querySelectorAll('#hud button,#minimap')].filter(x=>x.offsetWidth)
     const errors=[]
     for(const el of controls){
       const b=el.getBoundingClientRect()
       if(b.left<-.5||b.top<-.5||b.bottom>innerHeight+.5||b.right>innerWidth+.5)errors.push('off '+el.id)
       const front=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
       if(!el.contains(front))errors.push(el.id+' covered by '+front?.closest('button')?.id)
       if(!el.matches('[data-upgrade]'))continue
       for(const other of controls){
         if(other===el||other.id===('skill'+el.dataset.upgrade)||el.id==='up4'&&other.id==='portrait')continue
         const r=other.getBoundingClientRect()
         if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>2&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>2)errors.push(el.id+' overlaps '+other.id)
       }
     }
     return errors
   })
   if(issues.length)console.log('layout',width,height,issues)
   return issues
 }
 try{
   await page.goto(url)
   if(!touch){
     const stats=await page.evaluate(async()=>{
       // The module boot script imports the simulation asynchronously. Give it
       // time to populate skill types and rank data before reading the roster.
       await import('./sim.js')
       const {HEROES}=await import('./data.js')
       const {learning}=await import('./learningRules.js')
       const {quickInfo}=await import('./skillHud.js')
       const {attribute}=await import('./learning.js')
       const state={settings:{cooldown:1},freeCast:false}
       const card=document.createElement('aside')
       let count=0
       for(const def of HEROES){
         const h={code:def.id,level:25,points:10,attributeRank:0,skillLevels:[0,0,0,0],damage:100,str:65,int:65,agi:60,hp:700,maxHp:1500,maxMp:500,mp:400,x:0,y:0}
         for(const [i,d] of [...def.skills,attribute].entries()){
           const {max}=learning(h,i)
           for(let r=0;r<=max;r++){
             if(i===4)h.attributeRank=r
             else h.skillLevels[i]=r
             card.innerHTML=quickInfo(h,state,d,i)
             if(/NaN|undefined|Infinity/.test(card.textContent)||!card.querySelector('.quickRows b')||
                card.querySelector('strong')?.textContent!==d.name||
                card.querySelector('footer span')?.textContent!==r+'/'+max||
                (r===max&&card.querySelector('.gain')))throw Error(def.id+' '+d.id+' rank '+r+' '+card.textContent)
             count++
           }
         }
       }
       return {heroes:HEROES.length,cards:count}
     })
     console.log('Skill details',stats)
   }
   await tap('[data-rules="training"]')
   await tap('#start')
   await el('#loading').waitFor({state:'hidden',timeout:90000})
   await el('#up1').waitFor()
   for(let n=0;n<3;n++)await tap('#speed')
   assert.equal(await el('#speed').innerText(),'0.5×')
   assert.equal(await el('[data-upgrade]:visible').count(),3)
   await snap('start')
   if(!touch){
     await el('#skill1').hover()
     await tooltip.waitFor()
     assert.match(await tooltip.innerText(),/Storm Bolt/)
     await page.mouse.move(200,130);await hide()
   }
   await tap('#skill3')
   await tooltip.waitFor()
   assert.match(await tooltip.innerText(),/Cần tướng cấp 6/)
   assert.equal(await el('#veil').isVisible(),false)
   await tap('#up1')
   await el('#rank1 .lit').waitFor()
   assert.equal(await el('[data-upgrade]:visible').count(),0)
   const first=await readSave()
   assert.deepEqual(first.ranks,[0,1,0,0])
   checkPoints(first,1)
   await tap('#practice19');await tap('[data-practice="level"]')
   await el('#up4').waitFor()
   assert.equal(await el('[data-upgrade]:visible').count(),5)
   const before=await readSave()
   if(touch){
     await page.locator('#toast').waitFor({state:'hidden',timeout:7000})
     await snap('arc')
   }
   await hold('#skill1',async()=>{
     assert.match(await tooltip.innerText(),/Bậc 1 → 2/)
     assert.equal(await tooltip.locator('.gain').first().textContent(),'179')
     assert.equal(await el('#aim').isVisible(),false)
     assert.equal(await el('#m19Cancel').isVisible(),false)
     await snap('inspect')
   })
   assert.equal(await el('#aim').isVisible(),false)
   const held=await readSave()
   assert.deepEqual(held,before)
   const layoutIssues=[]
   if(touch){
     for(const [w,h] of [[390,844],[360,740],[320,568],[568,320],[640,360],[960,540],[1280,720],[844,390]]){
       layoutIssues.push(...await layout(w,h))
       if(w===390||w===568||w===320){
         await tap('#skill0')
         await tooltip.waitFor()
         await snap('width'+w)
       }
     }
     await hold('#up4',async()=>assert.match(await tooltip.innerText(),/Sức mạnh/))
     assert.deepEqual(await readSave(),before)
   }else layoutIssues.push(...await layout(size.width,size.height))
   await tap('#up4')
   await page.waitForFunction(()=>Number(document.querySelector('#learnOpen b').textContent)===Number(document.querySelector('#lv').textContent)-2)
   const bonus=await readSave()
   assert.equal(bonus.str,before.str+3)
   assert.equal(bonus.stats,1)
   checkPoints(bonus,2)
   await tap('#up1')
   await el('#rank1 .lit').nth(1).waitFor()
   checkPoints(await readSave(),3)
   await tap('#up3')
   await el('#rank3 .lit').waitFor()
   await hold('#skill3',async()=>assert.match(await tooltip.innerText(),/Avatar/))
   const ult=await readSave()
   assert.deepEqual(ult.ranks,[0,2,0,1])
   checkPoints(ult,4)
   assert.deepEqual(ult.cd,[0,0,0,0])
   await tap('#practice19');await tap('[data-practice="dummy"]')
   await tap('#skill1')
   if(!touch){await el('#aim').waitFor();await tap('#skill1')}
   await page.waitForFunction(()=>Number(document.querySelector('#cd1').textContent)>0)
   await hold('#skill1',async()=>assert.match(await tooltip.innerText(),/Bậc 2 → 3/))
   await tap('#learnOpen')
   await el('#learnBody').waitFor()
   await tap('#learnLater')
   await hide()
   const moving=touch?await movingSkills():undefined
   assert.deepEqual(errors,[])
   assert.deepEqual(layoutIssues,[])
   evidence.push({name,first,held,bonus,ult,moving,errors,layoutIssues})
   console.log(name,'passed')
 }catch(e){
   console.log(name,errors,await el('#hud').innerText().catch(()=>''));await snap('failure').catch(()=>{})
   throw e
 }finally{await page.close()}
}
try{
 await withServer(async({url})=>{
  for(const touch of [true,false])await exercise(url,touch)
 })
 await save('skillHud19',evidence)
}finally{await browser.close()}
