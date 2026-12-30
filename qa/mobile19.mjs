// Headless Chromium with real pointer capture, synthetic touches and isolated test units.
// Use --game after integration to check the actual HUD and game at the same sizes.
import {chromium,watch,save,shot,root,withServer} from './fixture.mjs'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const game=process.argv.includes('--game')||process.argv.includes('--game-local')
const browser=await chromium()
const sizes=[[844,390],[640,360],[568,320],[960,540],[1280,720],[390,844],[360,740],[320,568],[430,932],[932,430],[667,375],[768,1024],[1024,768]]
const results=[]
let page
async function box(selector){
  const b=await page.locator(selector).boundingBox()
  assert(b,'not visible '+selector)
  return {x:b.x+b.width/2,y:b.y+b.height/2}
}
async function drag(selector,dx,dy){
  const p=await box(selector)
  await page.mouse.move(p.x,p.y)
  await page.mouse.down()
  await page.mouse.move(p.x+dx,p.y+dy,{steps:8})
  await page.mouse.up()
}
async function layout(size,mode){
  const [width,height]=size
  await page.setViewportSize({width,height})
  const issues=await page.evaluate(()=>{
    const list=[...document.querySelectorAll('#hud button,#hud canvas')].filter(el=>el.offsetWidth&&el.offsetHeight)
    const errors=[]
    const name=el=>el.id||el.title
    const rect=selector=>document.querySelector(selector).getBoundingClientRect()
    const panel=rect('.character'),utilities=rect('.extras'),bars=rect('#life'),bag=rect('#items')
    const clock=document.querySelector('#scores')?.getBoundingClientRect()
    const center=clock?clock.left+clock.width/2:innerWidth/2
    if(Math.abs(panel.left+panel.width/2-center)>1)errors.push('player not centered')
    if(innerHeight-panel.bottom<7||innerHeight-panel.bottom>9)errors.push('wrong bottom margin')
    const row=rect('#playerEffects')
    if(row.width&&(row.bottom>panel.top||row.left<panel.left||row.right>panel.right))errors.push('effect row outside panel')
    for(const badge of document.querySelectorAll('#playerEffects span')){
      if(badge.scrollWidth>badge.clientWidth+1)errors.push('effect overflow')
    }
    if(utilities.right>panel.left-3)errors.push('utilities cover player')
    if(bag.bottom>panel.bottom||bars.height<10||document.querySelectorAll('#items button').length!==6)errors.push('stats or items clipped')
    for(const control of document.querySelectorAll('[data-skill],.skill [data-upgrade],[data-strike],#m19Stick')){
      const r=control.getBoundingClientRect()
      if(r.width&&r.left<panel.right&&r.right>panel.left&&r.bottom>(row.width?row.top:panel.top))errors.push(name(control)+' covers player')
    }
    for(const el of list){
      const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2
      if(b.left<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5)errors.push('off screen '+name(el))
      const front=document.elementFromPoint(x,y)
      if(!el.contains(front))errors.push(name(el)+' under '+(front?.closest('button')?.id||front?.className||front?.tagName))
      for(const sibling of list.slice(list.indexOf(el)+1)){
        const a=sibling.getBoundingClientRect()
        const w=Math.min(b.right,a.right)-Math.max(b.left,a.left),h=Math.min(b.bottom,a.bottom)-Math.max(b.top,a.top)
        // Circle corners are outside the hit area. Check actual shape separation.
        if(w>3&&h>3){
          const circle=node=>getComputedStyle(node).borderTopLeftRadius==='50%'
          const owner=el.closest('.skill,.heroFace')
          if(owner&&owner.contains(sibling)&&[el,sibling].some(node=>node.hasAttribute('data-upgrade')))continue
          if(circle(el)&&circle(sibling)&&Math.hypot(x-a.x-a.width/2,y-a.y-a.height/2)>=(a.width+b.width)/2-1)continue
          errors.push(name(el)+' intersects '+name(sibling)+' '+Math.round(w)+'x'+Math.round(h))
        }
      }
    }
    return errors
  })
  results.push({width,height,mode,issues})
  if(issues.length)console.log({width,height,mode,issues})
}
async function main(url,context=browser){
  page=await context.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  const issues=await watch(page)
  page.setDefaultTimeout(120000)
  if(!game){
    const html=await readFile(join(root,'public','index.html'),'utf8')
    await page.route(url+'/',route=>route.fulfill({contentType:'text/html',body:html.split('<script type="module">')[0]}))
  }
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
  if(game){
    await page.locator('#start').click()
    await page.locator('#loading').waitFor({state:'hidden'})
    await page.locator('#m19MoveZone').waitFor()
    assert.equal(await page.locator('#m19Stick').isVisible(),false)
    await page.waitForFunction(()=>document.getElementById('timer')?.textContent!=='00:00',null,{timeout:120000})
    await shot(page,'mobile19-match')
    await shot(page,'player-hud-landscape')
    await page.setViewportSize({width:1280,height:720})
    await page.locator('#menu').tap()
    await page.locator('#input19').tap()
    await page.locator('[data-m19-mode="rts"]').tap()
    await page.locator('#m19Done').tap()
    if(await page.locator('#resume').isVisible())await page.locator('#resume').tap()
    await page.locator('#m19MoveZone').waitFor({state:'hidden'})
    await shot(page,'player-hud-pc')
    await page.locator('#menu').tap()
    await page.locator('#input19').tap()
    await page.locator('[data-m19-mode="moba"]').tap()
    await page.locator('#m19Done').tap()
    if(await page.locator('#resume').isVisible())await page.locator('#resume').tap()
    await page.locator('#m19MoveZone').waitFor()
    await page.setViewportSize({width:390,height:844})
    await shot(page,'player-hud-portrait')
    await page.setViewportSize({width:844,height:390})
    await drag('#m19MoveZone',55,-20)
    await page.locator('#m19Attack').tap()
    await page.locator('#skill0').tap()
    await page.locator('#skillTip').waitFor()
    await page.locator('#up0').tap()
    await page.locator('#rank0 .lit').waitFor()
    await page.locator('#veil').waitFor({state:'hidden'})
  }else{
    await page.evaluate(async()=>{
      const {initMobile}=await import('/mobile19.js')
      const {HEROES}=await import('/data.js')
      const d=HEROES[0],h={code:d.id,id:1,team:0,x:-3908,y:-1920,hp:300,mp:400,cd:[0,0,0,0],skillLevels:[1,1,1,1],speed:320}
      const s=window.match={time:10,winner:null,units:[h,{kind:'hero',team:1,hp:400,x:-3400,y:-1920,id:2},{kind:'creep',team:1,hp:400,x:-3750,y:-1920,id:3}]}
      document.querySelector('#home').hidden=true
      const hud=document.querySelector('#hud')
      hud.hidden=false
      hud.innerHTML=`<div class="mapBox"><canvas id="minimap" width="450" height="245"></canvas><small id="wave">Đợt 1</small></div>
        <div class="cameraControls"><button class="square" id="plus">+</button><button class="square" id="minus">−</button><button class="square" id="focus">◉</button></div>
        <div class="character"><div id="playerEffects" hidden></div><div class="heroFace"><button id="portrait"><img src="${d.icon}"><b id="lv">7</b></button><button id="up4" data-upgrade="4">+</button></div><div class="stats"><strong>${d.name}</strong><div class="bar" id="life">300</div><div class="bar" id="mana">400</div><div id="xp"></div><div id="items">${'<button></button>'.repeat(6)}</div></div></div>
        <div class="actions"><div class="extras"><button id="learnOpen">K</button><button id="stop">■</button><button id="recall">⌂<span>Về nhà</span></button><button id="auto">⚔ Auto</button></div><div class="skillbar">${d.skills.map((sk,i)=>'<div class="skill"><button id="up'+i+'" data-upgrade="'+i+'">+</button><button id="skill'+i+'" data-skill="'+i+'"><img src="'+sk.icon+'"></button><i>◆</i></div>').join('')}</div></div>`
      const report=window.report={actions:[],locks:[],points:[],warnings:[],echoes:0}
      document.addEventListener('click',e=>{if(e.target.closest('[data-skill]'))report.echoes++})
      const veil=document.getElementById('veil')
      window.pad=initMobile({
        getHero:()=>h,getState:()=>s,view:{lock:id=>report.locks.push(id),aimPoint:p=>report.points.push(p)},
        issue:a=>report.actions.push(a),skill:i=>report.actions.push({type:'delegate',i}),aim:()=>{},
        toast:v=>report.warnings.push(v),paused:()=>!veil.hidden,close:()=>veil.hidden=true,
        modal:(kind,title,html)=>{veil.hidden=false;document.querySelector('#modal').innerHTML=html}
      })
    })
    await page.locator('#m19MoveZone').waitFor()
    assert.equal(await page.locator('#m19Stick').isVisible(),false)
    await page.locator('#m19Attack').tap()
    await drag('#m19MoveZone',60,-20)
    await drag('#skill1',-75,0)
    await page.locator('#skill2').tap()
    const start=await box('#skill0')
    await page.mouse.move(start.x,start.y)
    await page.mouse.down()
    const drop=await box('#m19Cancel')
    await page.mouse.move(drop.x,drop.y,{steps:5})
    await page.mouse.up()
    const report=await page.evaluate(()=>window.report)
    console.log(report.actions,report.locks,report.warnings)
    assert.deepEqual(report.actions.map(x=>x.type).filter((x,i,l)=>x!=='move'||l[i-1]!==x),['attack','move','stop','cast','delegate'])
    assert.equal(report.actions.at(-2).target,3)
    assert.equal(report.echoes,0)
    assert.equal(report.actions[0].target,2)
    assert.equal(report.points.at(-1),null)
    assert.deepEqual(report.warnings,[])
    await drag('#m19Attack',15,0)
    assert.equal(await page.getAttribute('#m19Attack','aria-pressed'),'true')
    assert.equal(await page.evaluate(()=>report.actions.at(-1).target),3)
    await page.locator('#m19Attack').tap()
    assert.equal(await page.evaluate(()=>report.actions.at(-1).target),3)
    await page.locator('#stop').tap()
    assert.equal(await page.getAttribute('#m19Attack','aria-pressed'),'false')
    await page.evaluate(()=>{
      const [h]=match.units
      Object.assign(h,{damage:95,range:210})
      match.units.push({kind:'creep',team:1,hp:27,x:h.x+193,y:h.y,id:4},{kind:'tower',team:1,hp:3000,x:h.x+310,y:h.y,id:5})
      pad.update()
    })
    await page.locator('#m19Creep').tap()
    await page.locator('#m19Tower').tap()
    assert.deepEqual(await page.evaluate(()=>report.actions.slice(-2)),[
      {type:'attack',target:4,only:'creep'},{type:'attack',target:5,only:'tower'}])
    const minion=await box('#m19Creep')
    await page.mouse.move(minion.x,minion.y)
    await page.mouse.down()
    await page.evaluate(()=>match.units.find(u=>u.id===4).hp=0)
    await page.waitForFunction(()=>{pad.update();return report.actions.at(-1).target===3})
    await page.mouse.up()
    await page.evaluate(()=>match.units.find(u=>u.kind==='tower').hp=0)
    const num=await page.evaluate(()=>report.actions.length)
    await page.locator('#m19Tower').tap()
    assert.equal(await page.evaluate(()=>report.actions.length),num)
    assert.match(await page.evaluate(()=>report.warnings.at(-1)),/trụ/)
    await page.waitForFunction(()=>{pad.update();return document.querySelector('#m19Tower').classList.contains('empty')})
    await shot(page,'mobile19-fixture')
    await page.evaluate(async()=>{
      const {updatePlayerEffects}=await import('/playerHud.js')
      const row=document.querySelector('#playerEffects')
      const h={hp:300,stun:.9,slow:2.8,shield:400,shieldUntil:22,buff:3}
      updatePlayerEffects(row,h,20)
      if(row.textContent!=='Choáng1sChậm3s+2')throw Error('Effect order or overflow')
      updatePlayerEffects(row,{hp:300,shield:100,shieldUntil:22},22)
      if(!row.hidden||row.children.length)throw Error('Expired shield')
      updatePlayerEffects(row,{...h,slow:0},20)
    })
  }
  for(const size of sizes)await layout(size,'default')
  if(!game){
    for(const extreme of ['max','min']){
      await page.evaluate(extreme=>{
        window.pad.settings()
        for(const input of document.querySelectorAll('#m19Layout input')){
          input.value=input[extreme]
          input.dispatchEvent(new Event('input',{bubbles:true}))
        }
        document.querySelector('#m19Done').click()
      },extreme)
      for(const size of sizes)await layout(size,extreme)
    }
    await page.evaluate(()=>window.pad.settings())
    await page.locator('[data-m19-mode=rts]').click()
    await page.locator('#m19Done').click()
    await page.locator('#skill0').tap()
    assert.equal(await page.evaluate(()=>window.report.echoes),1)
    assert.equal(await page.locator('#m19Stick').isVisible(),false)
    for(const size of sizes)await layout(size,'rts')
    await page.evaluate(()=>window.pad.dispose())
    assert.equal(await page.locator('#m19Pad').count(),0)
    assert.equal(await page.locator('#m19MoveZone').count(),0)
  }
  console.log('Console issues',issues,'layouts',results.length)
  await save(game?'mobile19-game':'mobile19-fixture',{issues,results})
  assert.deepEqual(issues,[])
  assert.equal(results.filter(x=>x.issues.length).length,0)
}
try{
  if(game&&!process.argv.includes('--game-local'))await withServer(({url})=>main(url))
  else{
    const host='http://127.0.0.1:19525'
    const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:844,height:390}})
    await context.route(host+'/**',async route=>{
      const p=new URL(route.request().url()).pathname.slice(1)
      const body=await readFile(join(root,'public',p||'index.html'))
      const contentType=!p?'text/html':p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':
        p.endsWith('.png')?'image/png':p.endsWith('.jpg')?'image/jpeg':p.endsWith('.wav')?'audio/wav':
          p.endsWith('.json')?'application/json':'application/octet-stream'
      return route.fulfill({contentType,body})
    })
    await main(host,context)
  }
}finally{await browser.close()}
