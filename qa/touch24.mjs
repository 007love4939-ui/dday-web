// Test the real phone layout with separate touch IDs and a camera scale measurement.
import assert from 'node:assert/strict'
import {chromium,withServer,watch,shot,save} from './fixture.mjs'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
const results=[]
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1})
  const issues=await watch(page)
  page.setDefaultTimeout(65000)
  const session=await page.context().newCDPSession(page)
  const touch=(kind,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touch'+kind,touchPoints})
  const state=()=>page.evaluate(()=>{
    const stick=document.querySelector('#m19Stick'),b=stick.getBoundingClientRect()
    const p=view.world(innerWidth/2,innerHeight/2),a=view.world(innerWidth/2+100,innerHeight/2)
    return {x:b.x+b.width/2,y:b.y+b.height/2,show:b.width>0&&stick.classList.contains('active'),
      scale:a.x-p.x,center:p,actions:actions.map(a=>a.type),picks:picks.length,pans:pans.length}
  })
  const settle=async()=>{await page.evaluate(async()=>{
    for(let i=0;i<10;i++){await new Promise(r=>requestAnimationFrame(r));frame()}
  })}
  const checkStick=async({x,y})=>{
    const b=await state()
    assert.ok(b.show&&Math.hypot(x-b.x,y-b.y)<1.1,JSON.stringify(b))
  }
  try{
    await page.route(url+'/',async route=>{
      const response=await route.fetch()
      await route.fulfill({response,body:(await response.text()).split('<script type="module">')[0]})
    })
    await page.goto(url+'/')
    await page.evaluate(async()=>{
      const {initMobile}=await import('./mobile19.js')
      const {createRenderer}=await import('./renderer.js')
      const {createGame}=await import('./sim.js')
      const s=createGame({rules:'training',size:1,slots:[{team:0,id:0,hero:'Hmkg'},{team:1,id:5,hero:'Uear',bot:true}],seed:54})
      const h=s.units.find(u=>u.kind==='hero'&&u.slot===0)
      const $=id=>document.getElementById(id)
      $('home').hidden=true
      $('hud').hidden=$('field').hidden=false
      window.actions=[];window.picks=[];window.pans=[]
      window.view=createRenderer($('game'),{onPick:p=>picks.push(p),onPan:()=>pans.push(1)})
      view.quality('low')
      window.pad=initMobile({getHero:()=>h,getState:()=>s,issue:a=>actions.push(a),
       skill:()=>{},view,aim:()=>{},toast:()=>{},paused:()=>window.paused})
      window.frame=()=>{view.render(s,0,.016);pad.update()}
      frame()
      await view.ready()
      frame()
    })
    for(const [width,height] of [[844,390],[390,844]]){
      await page.setViewportSize({width,height})
      await settle()
      const pt=(id,x,y)=>({id,x:Math.round(width*x),y:Math.round(height*y)})
      const left=pt(0,.16,.68),drag=pt(0,.24,.64),right=pt(1,.60,.23),near=pt(2,.72,.23),far=pt(2,.90,.23)
      const initial=await state()
      assert.equal(initial.show,false)
      await touch('Start',left)
      await checkStick(left)
      assert.equal((await state()).actions.length,initial.actions.length)
      await touch('Move',drag)
      await checkStick(left)
      assert.equal((await state()).actions.at(-1),'move')
      await touch('Start',drag,right)
      await touch('Start',drag,right,near)
      await touch('Move',drag,right,far)
      await settle()
      const zoomed=await state()
      console.log(width,'spread',initial.scale,zoomed.scale)
      assert.ok(zoomed.scale<initial.scale*.8)
      await checkStick(left)
      await touch('Move',drag,right,near)
      await settle()
      const back=await state()
      console.log(width,'pinch',zoomed.scale,back.scale)
      assert.ok(back.scale>zoomed.scale*1.3)
      await touch('End',near)
      await touch('Move',drag,pt(1,.67,.26))
      await touch('End',pt(1,.67,.26))
      await checkStick(left)
      await touch('Move',pt(0,.58,.53))
      await checkStick(left)
      await touch('End')
      const end=await state()
      assert.equal(end.show,false)
      assert.equal(end.picks,0)
      assert.equal(end.pans,0)
      assert.equal(end.actions.at(-1),'stop')
      const upper=pt(0,.425,.21)
      await touch('Start',upper)
      await checkStick(upper)
      await touch('Move',pt(0,.37,.25))
      await touch('Cancel')
      assert.equal((await state()).show,false)
      assert.equal((await state()).actions.at(-1),'stop')
      await touch('Start',left)
      await touch('Move',drag)
      await page.evaluate(()=>{window.paused=true;pad.update()})
      await touch('End')
      assert.equal((await state()).show,false)
      await page.evaluate(()=>{window.paused=false;pad.update()})
      results.push({width,height,scale:[initial.scale,zoomed.scale,back.scale],pans:end.pans,picks:end.picks})
    }
    await page.evaluate(()=>{pad.dispose();view.dispose()})
    await page.setViewportSize({width:844,height:390})
    await page.unroute(url+'/')
    await page.goto(url+'/')
    await page.locator('[data-rules="training"]').first().tap()
    await page.locator('#start').tap()
    await page.waitForFunction(()=>document.querySelector('#timer')?.innerText>='00:01'&&document.querySelector('#loading')?.hidden)
    const stick=page.locator('#m19Stick')
    assert.equal(await stick.isVisible(),false)
    await shot(page,'touch24-idle')
    await touch('Start',{x:115,y:276,id:0})
    await touch('Move',{x:151,y:255,id:0})
    await stick.waitFor()
    await shot(page,'touch24-moving')
    await touch('End')
    assert.equal(await stick.isVisible(),false)
    await page.locator('#menu').tap()
    await page.locator('#input19').tap()
    assert.match(await page.locator('#m19Help').innerText(),/chụm lại/)
    await page.locator('[data-m19-mode="rts"]').tap()
    await page.locator('#m19Done').tap()
    assert.equal(await page.locator('#m19MoveZone').isVisible(),false)
    assert.deepEqual(issues,[])
    await save('touch24',{results,issues})
    console.log('Floating joystick and right pinch passed',results)
  }catch(e){
    console.log('issues',issues,await state().catch(()=>null))
    await page.screenshot({path:'qa/results/touch24-fail.png'})
    throw e
  }finally{await page.close()}
 })
}finally{await browser.close()}
