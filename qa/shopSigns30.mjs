// Exercise actual canvas and joystick pointer handlers without a moving camera.
import assert from 'node:assert/strict'
import {chromium,shot,watch,withServer} from './fixture.mjs'

const browser=await chromium()
try{
  await withServer(async({url})=>{
    for(const mobile of [false,true]){
      const viewport=mobile?{width:844,height:390}:{width:1280,height:720}
      const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile})
      const issues=await watch(page)
      try{
        await page.route(url+'/signs-test',route=>route.fulfill({contentType:'text/html',body:`<!doctype html>
          <meta name="viewport" content="width=device-width,initial-scale=1">
          <link rel="icon" href="data:,">
          <link rel="stylesheet" href="/mobile19.css">
          <style>body{margin:0}[hidden]{display:none!important}#game,#hud{position:absolute;inset:0;width:100vw;height:100vh}#hud{pointer-events:none}</style>
          <canvas id="game"></canvas><div id="hud"></div>`}))
        await page.goto(url+'/signs-test')
        await page.evaluate(async()=>{
          const [{createRenderer},{createGame},{HEROES},{initMobile},{shops30}]=await Promise.all([
            import('/renderer.js'),import('/sim.js'),import('/data.js'),import('/mobile19.js'),import('/trade30.js')
          ])
          const slots=[0,1].map(team=>({id:team*5,team,hero:HEROES.find(u=>u.team===team).id,bot:false,name:'Tester'}))
          const state=createGame({rules:'classic',size:1,slots,seed:777})
          const hero=state.units.find(u=>u.kind==='hero'&&u.slot===0)
          const taps=[],moves=[]
          const view=createRenderer(document.getElementById('game'),{onPick:p=>{taps.push(p);return false}})
          const pad=initMobile({view,getHero:()=>hero,getState:()=>state,issue:p=>moves.push(p),aim:i=>view.target(i)})
          const render=()=>view.render(state,0)
          render()
          await view.ready()
          render()
          const project=id=>{
            const a=shops30(state).find(u=>u.id===id&&u.team===0)
            const p=view.project(a.x,a.y)
            return {x:Math.round(p.x),y:Math.round(p.y),id}
          }
          window.marketTest={state,hero,taps,moves,view,pad,render,project}
        })
        const press=({x,y})=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y)
        const [left,right]=await page.evaluate(()=>['ngad0','n01X'].map(marketTest.project))
        assert(left.x<viewport.width/2&&right.x>viewport.width/2)
        await shot(page,'shops30-'+(mobile?'mobile':'desktop'))
        for(const p of [left,right]){
          await press(p)
          const last=await page.evaluate(()=>marketTest.taps.at(-1))
          assert.equal(last?.site,p.id,JSON.stringify({mobile,p,last}))
        }
        if(mobile){
          await page.mouse.move(left.x,left.y)
          await page.mouse.down()
          await page.mouse.move(left.x+45,left.y,{steps:3})
          await page.mouse.up()
          const moves=await page.evaluate(()=>marketTest.moves.map(p=>p.type))
          assert(moves.includes('move')&&moves.at(-1)==='stop',JSON.stringify(moves))
        }
        assert.equal(await page.evaluate(()=>marketTest.taps.length),2)
        await page.evaluate(()=>marketTest.view.target(0))
        await press(right)
        assert.equal(await page.evaluate(()=>marketTest.taps.at(-1).site),undefined)
        await page.evaluate(()=>{marketTest.pad.dispose();marketTest.view.dispose()})
        assert.deepEqual(issues,[])
        console.log(mobile?'mobile':'desktop',left,right,'OK')
      }finally{await page.close()}
    }
  })
}finally{await browser.close()}
