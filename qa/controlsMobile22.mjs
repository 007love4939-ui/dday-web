// Isolate pointer handling from GPU timing. Use the actual styles, roster and controls.
import {chromium,root,watch,shot,save} from './fixture.mjs'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium()
try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  const errors=await watch(page)
  const host='http://127.0.0.1:19522'
  await page.route(host+'/**',async route=>{
    const rel=new URL(route.request().url()).pathname.slice(1)
    const bytes=await readFile(join(root,'public',rel||'index.html'))
    const contentType=!rel?'text/html':rel.endsWith('.js')?'application/javascript':rel.endsWith('.css')?'text/css':
      rel.endsWith('.png')?'image/png':'image/jpeg'
    return route.fulfill({contentType,body:rel?bytes:bytes.toString().split('<script type="module">')[0]})
  })
  await page.goto(host)
  await page.evaluate(async()=>{
    const {initMobile}=await import('/mobile19.js')
    const {HEROES}=await import('/data.js')
    const d=HEROES[0]
    const h={kind:'hero',code:d.id,id:1,team:0,x:-3908,y:-1920,hp:300,mp:500,range:250,
      cd:[0,0,0,0],skillLevels:[1,1,1,1],speed:320}
    window.s={time:1,rules:'classic',units:[h,...HEROES.slice(1,6).map((hero,i)=>({
      kind:'hero',code:hero.id,id:i+2,team:1,x:h.x+110+i*90,y:h.y,hp:490-i*80,maxHp:500,slot:i+1
    }))]}
    window.actions=[];window.points=[];window.locks=[]
    const hud=document.querySelector('#hud'),veil=document.querySelector('#veil')
    document.querySelector('#home').hidden=true
    hud.hidden=false
    hud.innerHTML='<div class="actions"><div class="skillbar">'+d.skills.map((sk,i)=>
      '<div class="skill"><button data-skill="'+i+'"><img src="'+sk.icon+'"></button><button data-upgrade="'+i+'">+</button></div>'
    ).join('')+'</div></div>'
    window.pad=initMobile({getState:()=>s,getHero:()=>h,issue:a=>actions.push(a),
      view:{lock:id=>locks.push(id),aimPoint:p=>points.push(p)},toast:()=>{},skill:()=>{},aim:()=>{},
      modal:(kind,title,html)=>{
        veil.hidden=false
        const box=document.getElementById('modal')
        box.className='panel '+kind
        box.innerHTML='<div class="modalHead"><h2>'+title+'</h2></div><div class="scroll">'+html+'</div>'
      },close:()=>{veil.hidden=true},paused:()=>!veil.hidden})
  })
  const faces=page.locator('#m22Portraits button')
  assert.equal(await faces.count(),5)
  await faces.nth(2).tap()
  assert.equal(await faces.nth(2).getAttribute('aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>actions.length),0)
  await page.locator('#m19Attack').tap()
  await page.locator('[data-skill="1"]').tap()
  assert.deepEqual(await page.evaluate(()=>actions.map(a=>[a.type,a.target])),[['attack',4],['cast',4]])
  await shot(page,'v22-portraits')
  await page.evaluate(()=>{s.units[3].cloakUntil=10})
  await page.waitForFunction(()=>{pad.update();return document.querySelectorAll('#m22Portraits button').length===4})
  assert.equal(await page.locator('#m19Attack').getAttribute('aria-pressed'),'false')
  await page.evaluate(()=>pad.settings())
  await page.selectOption('#m22Priority','percent')
  await page.locator('[data-preset=large]').tap()
  await page.locator('#m19Done').tap()
  await page.locator('#m19Attack').tap()
  assert.deepEqual(await page.evaluate(()=>[actions.at(-1).target,JSON.parse(localStorage.getItem('judgement.touch.v24')).size]),[6,120])
  const b=await page.locator('[data-skill="1"]').boundingBox()
  const x=b.x+b.width/2,y=b.y+b.height/2
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+50,y)
  assert.ok(await page.locator('#m22Guide').isVisible())
  assert.equal(await page.evaluate(()=>points.at(-1).skillId),'AHtb')
  await shot(page,'v22-guide')
  await page.mouse.move(x,y)
  await page.mouse.up()
  assert.equal(await page.evaluate(()=>actions.length),3)
  assert.equal(await page.locator('#m22Guide').isVisible(),false)
  await page.evaluate(()=>{s.units[3].cloakUntil=0})
  await page.waitForFunction(()=>{pad.update();return document.querySelectorAll('#m22Portraits button').length===5})
  const sizes=[[844,390],[568,320],[640,360],[320,568],[390,844],[1280,720]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    const obscured=await faces.evaluateAll(list=>list.filter(el=>{
      const r=el.getBoundingClientRect()
      return r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||
        !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }).length)
    assert.equal(obscured,0,width+'x'+height)
  }
  await page.evaluate(()=>pad.dispose())
  assert.deepEqual(errors,[])
  await save('controlsMobile22',{sizes,errors,actions:await page.evaluate(()=>actions)})
  console.log('Portrait locks, quick casts, visibility, preferences, drag preview, cancel and six sizes passed.')
}finally{await browser.close()}
