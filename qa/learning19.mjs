// Run against an isolated server. Exercise the actual match and solo save flow.
import assert from 'node:assert/strict'
import { chromium, watch, withServer, shot, save } from './fixture.mjs'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
const checks=[]
async function exercise(url,touch){
  const name=touch?'touch':'desktop'
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1366,height:768},isMobile:touch,hasTouch:touch})
  const issues=await watch(page)
  page.setDefaultTimeout(35000)
  page.on('pageerror',e=>console.error('Error',e.message))
  const find=s=>page.locator(s)
  const tap=s=>touch?find(s).tap():find(s).click()
  const txt=s=>find(s).innerText()
  const choose=i=>tap('[data-learn="'+i+'"]')
  const snap=tag=>shot(page,'learn19-'+tag)
  const saved=async()=>{
    await tap('#menu')
    await tap('#save')
    const h=await page.evaluate(()=>{
      const {state,slot}=JSON.parse(localStorage.getItem('dday24:solo'))
      const u=state.units.find(v=>v.kind==='hero'&&v.slot===slot)
      return {level:u.level,skills:u.skillLevels,points:u.points,stat:u.attributeRank,str:u.str,mp:u.mp,hp:u.hp,cd:u.cd}
    })
    await tap('#resume')
    return h
  }
  try{
    await page.goto(url)
    await tap('[data-rules="training"]')
    await tap('#start')
    await find('#loading').waitFor({state:'hidden',timeout:90000})
    await find('#learnOpen').waitFor()
    await page.waitForFunction(()=>document.querySelector('#timer')?.textContent!=='00:00')
    await snap(name+'-hud')
    assert.equal(await txt('#learnOpen b'),'1')
    if(touch){await tap('#learnOpen');await choose(1)}
    else await page.keyboard.press('Shift+w')
    await find('#learnBody').waitFor()
    assert.match(await txt('#learnSummary'),/Storm Bolt/)
    assert.equal(await find('[data-learn]').count(),5)
    assert.match(await txt('#learnValues'),/choáng/i)
    await snap(name)
    for(const i of [0,1,2,3,4]){
      await choose(i)
      assert.equal(await find('#learnConfirm').isEnabled(),i<3)
      assert.equal(await txt('#learnPoints'),'1 điểm')
      assert.doesNotMatch(await txt('#learnValues'),/NaN|undefined|Infinity/)
    }
    if(touch){
      for(const [width,height] of [[390,844],[360,740],[320,568],[568,320],[640,360],[844,390]]){
        await page.setViewportSize({width,height})
        for(const i of [1,3,4]){
          await choose(i)
          if((width===390||width===568)&&i===1)await snap(name+'-'+width)
          if(width===568&&i===4){
            await snap(name+'-stats-568')
            const fits=await find('.lr-scroll').evaluate(el=>el.scrollHeight<=el.clientHeight+1)
            assert.ok(fits,'Attribute table should fit above the confirm button at 568x320')
          }
          const issues=await page.evaluate(()=>{
            const errors=[]
            for(const el of document.querySelectorAll('#modal button, #learnBody, .lr-scroll, #learnValues')){
              const b=el.getBoundingClientRect()
              if(!b.width)continue
              const id=el.id||el.className||el.dataset.learn
              if(b.left<0||b.top<0||b.right>innerWidth+1||b.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+2)errors.push([id,b.toJSON(),el.scrollWidth,el.clientWidth])
              if(el.matches('button')&&!el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)))errors.push('covered '+id)
            }
            return errors
          })
          assert.deepEqual(issues,[],width+'x'+height+' '+i+' '+JSON.stringify(issues))
        }
      }
    }
    await choose(3)
    await tap('#learnPreview')
    await find('#sc-stage[data-status="ready"]').waitFor()
    await find('#sc-stage[data-spell="AHav"]').waitFor({timeout:13000})
    await tap('#learnReplay')
    await snap(name+'-preview')
    await tap('#learnPreview')
    assert.equal(await find('#sc-stage').count(),0)
    await tap('#learnLater')
    const start=await saved()
    assert.deepEqual(start.skills,[0,0,0,0])
    assert.equal(start.points,1)
    assert.deepEqual(start.cd,[0,0,0,0])
    if(touch)await tap('#learnOpen')
    else await page.keyboard.press('k')
    await choose(1)
    await tap('#learnConfirm')
    await find('#veil').waitFor({state:'hidden'})
    const learned=await saved()
    assert.deepEqual(learned.skills,[0,1,0,0])
    assert.equal(learned.points,0)
    await tap('#learnOpen')
    await choose(0)
    assert.equal(await find('#learnConfirm').isDisabled(),true)
    await tap('#learnLater')
    await tap('#practice19')
    await tap('[data-practice="level"]')
    const leveled=await saved()
    await tap('#learnOpen')
    await choose(1)
    await snap(name+'-upgrade')
    await choose(4)
    await snap(name+'-stats')
    await tap('#learnConfirm')
    await choose(3)
    await find('#learnConfirm:enabled').waitFor()
    await tap('#learnConfirm')
    await tap('#learnLater')
    const upgraded=await saved()
    assert.equal(upgraded.stat,1)
    assert.equal(upgraded.str,leveled.str+3)
    assert.equal(upgraded.points,3)
    assert.deepEqual(upgraded.skills,[0,1,0,1])
    await page.reload()
    await tap('#resume')
    await find('#loading').waitFor({state:'hidden',timeout:90000})
    await tap('#learnOpen')
    await choose(4)
    assert.equal(await txt('[data-learn="4"] .lr-rank'),'1/10')
    assert.equal(await txt('#learnPoints'),'3 điểm')
    assert.deepEqual(issues,[])
    checks.push({name,start,learned,leveled,upgraded,issues})
    console.log(name,'passed')
  }catch(e){
    console.log(name,issues,await txt('body').catch(()=>''));await snap('failure-'+name).catch(()=>{})
    throw e
  }finally{await page.close()}
}
try{
 await withServer(async({url})=>{
   for(const touch of [false,true])await exercise(url,touch)
 })
 await save('learning19',checks)
}finally{await browser.close()}
