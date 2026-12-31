import {chromium,watch,shot,withServer,save} from './fixture.mjs'
import {createGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {sites30,goods30} from '../public/marketData30.js'
import assert from 'node:assert/strict'
const browser=await chromium()
const results=[]
const check=async({url})=>{
  for(const [width,height,team,touch] of (process.env.PORTRAIT_ONLY?[[390,844,0,true]]:[[1280,720,0,false],[844,390,1,true],[390,844,0,true]])){
    const name=(process.env.DDAY_TEST_URL?'deployed30-':'market30-')+(touch?(height>width?'portrait':'touch'):'desktop'),slot=team*5
    const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch})
    const page=await ctx.newPage()
    const issues=await watch(page)
    page.setDefaultTimeout(18000)
    const state=createGame({rules:'classic',size:1,seed:617,slots:[0,1].map(t=>{
      const hero=HEROES.find(d=>d.team===t)
      return {id:t*5,team:t,hero:hero.id,name:hero.name,bot:false}
    })})
    const h=state.units.find(u=>u.kind==='hero'&&u.slot===slot)
    Object.assign(h,{gold:20000,wood:130})
    await page.addInitScript(({state,slot})=>{
      localStorage.setItem('dday24:solo',JSON.stringify({state,slot}))
      localStorage.setItem('dday24:settings',JSON.stringify({muted:true}))
      window.shopsSeen=[]
      window.shopEvents=[]
      for(const type of ['pointerdown','pointerup','pointercancel','click']){
        window.addEventListener(type,e=>window.shopEvents.push([type,e.target.tagName,e.target.className?.baseVal||e.target.className,e.clientX,e.clientY]),true)
      }
      const p=CanvasRenderingContext2D.prototype,original=p.fillText
      p.fillText=function(str,x,y,...args){
        if(typeof str==='string'&&str.length<28&&x>0&&y>0){
          const tr=this.getTransform()
          window.shopsSeen.push([str,Math.round((tr.a*x+tr.c*y+tr.e)*innerWidth/this.canvas.width),Math.round((tr.b*x+tr.d*y+tr.f)*innerHeight/this.canvas.height)])
          if(window.shopsSeen.length>400)window.shopsSeen.splice(0,200)
        }
        return original.call(this,str,x,y,...args)
      }
    },{state,slot})
    try{
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
      await page.locator('#resume').click()
      await page.waitForFunction(()=>document.getElementById('loading').hidden&&document.getElementById('timer')?.textContent?.match(/^00:0[1-9]/),null,{timeout:95000})
      const click=async(el)=>touch?el.tap():el.click()
      const labels=sites30.filter(s=>s.team===team).map(s=>s.label)
      let points=await page.evaluate(names=>window.shopsSeen.filter(p=>names.some(n=>p[0].includes(n))).reverse().slice(0,16),labels)
      await shot(page,name+'-map')
      console.log(name,'points',JSON.stringify(points.slice(0,12)),issues.slice(-3))
      let found=false

      for(const [label,x,y] of [...new Map(points.map(p=>[p[0],p])).values()]){
        if(x<40||y<42||x>width-40||y>height-58)continue
        const top=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.tagName,[x,y])
        if(top!=='CANVAS'&&top!=='DIV')continue
        if(touch)await page.touchscreen.tap(x,y)
        else await page.mouse.click(x,y)
        try{await page.locator('.mk30').waitFor({timeout:750});found=true;break}catch{console.log(label,top,await page.evaluate(()=>window.shopEvents.slice(-4)))}
      }
      assert.ok(found,'shop not open: '+JSON.stringify((await page.evaluate(()=>window.shopsSeen.slice(-24)))))
      const shop=await page.locator('.mk30').getAttribute('data-shop')
      const site=sites30.find(d=>d.id===shop)
      assert.equal(site.team,team)
      assert.deepEqual(await page.locator('[data-product]').evaluateAll(a=>a.map(x=>x.dataset.product)),[...site.items,...site.units])
      for(const b of await page.locator('[data-product]').all()){
        await click(b)
        if(await page.locator('.mk30-buy').isEnabled())break
      }
      await page.waitForFunction(()=>[...document.querySelectorAll('.mk30 img')].every(el=>el.complete&&el.naturalWidth),null,{timeout:6000})
      await shot(page,name)
      const before=await page.locator('.mk30-funds').textContent()
      const product=await page.locator('[data-product][aria-pressed=true]').getAttribute('data-product')
      const available=await page.locator('.mk30-buy').isEnabled()
      assert.ok(available,'No product to test')
      if(available){
        await click(page.locator('.mk30-buy'))
        await page.waitForFunction(before=>document.querySelector('.mk30-funds').textContent!==before,before,{timeout:4000})
      }
      const after=await page.locator('.mk30-funds').textContent()
      const [gold,wood]=before.trim().split(/\s+/).map(Number)
      const [gold2,wood2]=after.trim().split(/\s+/).map(Number)
      assert.equal(gold-gold2,goods30[product].gold)
      assert.equal(wood-wood2,goods30[product].wood)
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('.mk30,#modal,.mk30-article,.mk30-list,.mk30-buy')].filter(b=>b.scrollWidth>b.clientWidth+2||b.getBoundingClientRect().bottom>innerHeight+1).map(b=>b.className))
      console.log(name,{shop,product,available,before,after,overflow,issues})
      assert.deepEqual(overflow,[])
      if(!touch)await page.keyboard.press('b')
      else await click(page.locator('.mk30-all'))
      await page.locator('#store19').waitFor({timeout:4500})
      await click(page.locator('#close'))
      await page.locator('#veil').waitFor({state:'hidden'})
      assert.deepEqual(issues,[])
      results.push({name,team,shop,product,available,before,after,overflow,issues})
      await save(process.env.DDAY_TEST_URL?'deployed30':'market30',results)
    }catch(e){
      console.log('ERROR',name,e.message,issues.slice(-5),(await page.locator('body').innerText()).slice(-370))
      await shot(page,name+'-error')
      process.exitCode=1
    }finally{await ctx.close()}
  }
}
try{if(process.env.DDAY_TEST_URL)await check({url:process.env.DDAY_TEST_URL});else await withServer(check)}
finally{await browser.close()}
