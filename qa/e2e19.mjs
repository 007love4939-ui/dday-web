// Real UI smoke tests against a temporary, loopback-only server. No existing
// browser profiles or saved games are opened. Run node qa/e2e19.mjs [test ...].
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, root, save, shot, watch, withServer } from './fixture.mjs'

process.env.JUDGEMENT_MDNS='0'
process.env.JUDGEMENT_ACCOUNTS=join(root,'qa','results','e2e19-temporary-accounts.json')
const expected=['menu19','net19','abilities','equipment','events19','store19','mobile19','lobby19','showcase']
for(const file of expected)await access(join(root,'public',file+'.js'))
for(const [file,sig] of [['public/main.js','renderHome'],['server.mjs','net19'],['public/sim.js','afterSpell']]){
  assert.ok((await readFile(join(root,file),'utf8')).includes(sig),'Missing '+sig+' in '+file)
}
const sizes={desktop:{width:1366,height:768},phone:{width:915,height:412}}
const name='e2e19-'
const cases={}
const results=[]
const cli=process.argv.slice(2)
const label=cli.length===1?cli[0]:'suite'

async function exercise(browser,url,key,fn){
  const pages=[]
  const row={test:key,screens:[],issues:[],checks:[],pass:false}
  results.push(row)
  const check=(what,value=true)=>{row.checks.push({what,value});console.log(key,what,JSON.stringify(value))}
  async function client(phone=false,tag=''){
    const page=await browser.newPage({
      viewport:phone?sizes.phone:sizes.desktop,deviceScaleFactor:1,isMobile:phone,hasTouch:phone
    })
    const issues=await watch(page)
    page.setDefaultTimeout(50000)
    const where=selector=>page.locator(selector).filter({visible:true}).first()
    const tap=async selector=>{
      const el=where(selector)
      if(phone)await el.tap()
      else await el.click()
    }
    const screen=async id=>{
      const result=await shot(page,name+key+'-'+tag+id)
      row.screens.push(result)
      return result
    }
    const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const play=async()=>{
      await where('#hud #timer').waitFor({timeout:60000})
      await where('#loading').waitFor({state:'hidden',timeout:90000})
      await page.waitForFunction(()=>/^\d+:\d+$/.test(document.querySelector('#timer')?.textContent)&&document.querySelector('#timer').textContent!=='00:00',null,{timeout:60000})
      await page.waitForFunction(()=>{const c=document.querySelector('#game');return c.width>10&&c.height>10&&c.clientWidth>=innerWidth-2})
      await settle()
    }
    const storage=key=>page.evaluate(key=>{
      const found=Object.keys(localStorage).find(k=>k.startsWith('dday')&&k.endsWith(':'+key))
      return found?JSON.parse(localStorage.getItem(found)):null
    },key)
    const snapshot=async()=>{
      await tap('#menu')
      await tap('#save')
      const saved=await storage('solo')
      assert(saved?.state,'Save not found')
      const {state,slot}=saved
      const heroes=state.units.filter(u=>u.kind==='hero')
      return {state,heroes,me:heroes.find(u=>u.slot===slot)}
    }
    const start=async(rule,size=1)=>{
      await tap('[data-size="'+size+'"]')
      await tap('[data-rules="'+rule+'"]')
      await tap('#start')
      await play()
    }
    const close=async()=>{
      if(!await where('#quit').isVisible())await tap('#menu')
      await tap('#quit');await tap('#exit')
      await where('#home #solo').waitFor()
    }
    const client={page,issues,tap,where,screen,settle,play,storage,snapshot,start,close}
    pages.push(client)
    await page.goto(url)
    await where('#solo').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    return client
  }
  console.log('Testing',key)
  const started=Date.now()
  try{
    await fn(client,check)
    assert.deepEqual(pages.flatMap(p=>p.issues),[])
    row.pass=true
  }catch(error){
    row.error=error.stack
    console.error(key,error.stack)
    for(const p of pages){
      const why=(await p.page.locator('body').innerText({timeout:2500}).catch(()=>'' )).slice(0,1800)
      console.error(why)
      await p.screen('failure').catch(()=>{})
    }
  }finally{
    row.issues=pages.flatMap(p=>p.issues)
    row.durationMs=Date.now()-started
    await Promise.all(pages.map(p=>p.page.close()))
    await save(name+key,row)
    console.log(key,row.pass?'PASS':'FAIL',row.durationMs,row.issues.slice(0,5))
  }
}

cases.solo=async(client,check)=>{
  const {page,tap,screen,where,play,snapshot,close}=await client()
  await screen('menu')
  await tap('[data-team="1"]')
  await tap('[data-size="3"]')
  await tap('[data-rules="fast"]')
  assert.equal(await page.inputValue('#level'),'4')
  await tap('#roster')
  await where('#search').waitFor()
  const pool=page.locator('[data-hero]:visible')
  assert.equal(await pool.count(),39)
  await where('#sc-stage[data-status="ready"]').waitFor()
  await tap('#sc-spin')
  await tap('[data-sc-skill="1"]')
  assert.equal(await where('[data-sc-skill="1"]').getAttribute('aria-pressed'),'true')
  await where('#sc-detail p').waitFor()
  check('3D hero and skill preview')
  await screen('heroes')
  const selected=await pool.nth(1).getAttribute('data-hero')
  await pool.nth(1).click()
  await where('#veil').waitFor({state:'hidden'})
  await tap('#start');await play()
  await tap('#auto')
  assert.equal(await page.locator('#speed').count(),0)
  await page.waitForFunction(()=>parseInt(document.querySelector('#timer')?.textContent.split(':')[1],10)>=5,null,{timeout:90000})
  await screen('field')
  await tap('#shop')
  await where('#modal.store').waitFor()
  await screen('store')
  await tap('#close')
  const a=await snapshot()
  assert.equal(a.state.rules,'fast')
  assert.equal(a.me.team,1)
  assert.equal(a.me.code,selected)
  assert.equal(a.heroes.length,6)
  assert.equal(a.heroes.filter(u=>u.bot&&u.difficulty===4).length,5)
  assert(a.state.wave>0)
  check('Hero, squads, difficulty and first wave',[selected,a.heroes.length,a.me.team,a.state.wave])
  for (const level of ['low','medium','high','ultra','auto']){
    await page.selectOption('#quality',level)
    assert.equal(await where('#quality').inputValue(),level)
  }
  check('Five quality settings')
  await page.reload();await tap('#resume');await play()
  await page.waitForFunction(min=>{
    const [m,s]=document.querySelector('#timer').textContent.split(':').map(Number)
    return 60*m+s>min
  },a.state.time,{timeout:60000})
  const b=await snapshot()
  assert.equal(a.state.seed,b.state.seed)
  assert.equal(a.me.code,b.me.code)
  assert(b.state.time>a.state.time)
  check('Save and resume',[a.state.time,b.state.time])
  await close()
}

cases.modes=async(client,check)=>{
  const {start,snapshot,close}=await client()
  for(const rules of ['classic','mid','random','survival']){
    await start(rules,2)
    const {state,heroes}=await snapshot()
    assert.equal(state.rules,rules)
    if(rules==='mid')assert.deepEqual(state.lanes,[1])
    if(rules==='classic')assert.equal(state.lanes.length,3)
    if(rules==='random')assert.equal(new Set(heroes.map(u=>u.code)).size,4)
    if(rules==='survival')assert(heroes.every(u=>u.team===0))
    check(rules,{heroes:heroes.map(h=>h.code),lanes:state.lanes})
    await close()
  }
}

cases.custom=async(client,check)=>{
  const {page,play,tap,screen,snapshot,close}=await client()
  await tap('[data-rules="custom"]')
  await tap('[data-size="1"]')
  const settings={level:100,gold:100000,waveInterval:5,cooldown:0}
  for(const [key,value] of Object.entries(settings))await page.fill('[data-custom="'+key+'"]',String(value))
  await screen('settings')
  await tap('#start');await play()
  const {state,heroes}=await snapshot()
  assert.equal(state.rules,'custom')
  assert.deepEqual(state.settings,{...settings,speed:1})
  assert(heroes.every(h=>h.level===100))
  check('All custom match options',state.settings)
  await close()
}

cases.botbattle=async(client,check)=>{
  const {page,start,snapshot,close,screen}=await client()
  await start('botbattle',3)
  await page.selectOption('#watch19','5')
  assert.equal(await page.inputValue('#watch19'),'5')
  await screen('field')
  const {heroes,state}=await snapshot()
  assert.equal(state.rules,'botbattle')
  assert.equal(heroes.length,6)
  assert(heroes.every(u=>u.bot&&u.difficulty===4))
  check('Bot-only simulation',heroes.map(u=>u.code))
  await close()
}

cases.mobile=async(client,check)=>{
  const {page,screen,start,tap,snapshot,close}=await client(true)
  await screen('menu')
  await start('training')
  await screen('training')
  const a=await snapshot()
  assert.equal(a.state.rules,'training')
  check('Training targets',a.heroes.length)
  await tap('#resume')
  const session=await page.context().newCDPSession(page)
  const center=async selector=>{
    const b=await page.locator(selector).boundingBox()
    assert(b&&b.width&&b.height,selector+' missing')
    const p={x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}
    assert(await page.evaluate(({selector,p})=>document.elementFromPoint(p.x,p.y)?.closest(selector)!=null,{selector,p}),'Covered '+selector)
    return p
  }
  const touch=(type,p)=>session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:p?[{id:0,...p}]:[]})
  const stick=await center('#m19MoveZone')
  await touch('Start',stick)
  await touch('Move',{...stick,x:stick.x+50})
  await page.waitForFunction(()=>document.querySelector('#m19Stick').classList.contains('active'))
  await page.evaluate(()=>new Promise(done=>{let frames=7;function tick(){if(--frames>0)requestAnimationFrame(tick);else done()}requestAnimationFrame(tick)}))
  await touch('End')
  const b=await snapshot()
  assert(b.me.x>a.me.x,'Joystick did not move hero')
  check('Joystick movement',[a.me.x,b.me.x])
  await tap('#resume')
  // The joystick can carry the hero past the dummy on a slow frame. Place
  // it one practice step in front before aiming toward the enemy side.
  await tap('#practice19');await tap('[data-practice="dummy"]')
  const sword=await center('#m19Attack')
  await touch('Start',sword)
  await touch('Move',{x:sword.x+(b.me.team?-44:44),y:sword.y})
  await touch('End')
  assert.equal(await page.getAttribute('#m19Attack','aria-pressed'),'true')
  await tap('#learnOpen')
  await tap('[data-learn="0"]')
  await tap('#learnConfirm')
  const skill=await center('#skill0')
  // Send both inputs together. Waiting for a slow GPU to acknowledge touchstart
  // before sending the first move can turn a drag into a stationary hold.
  await Promise.all([touch('Start',skill),touch('Move',{x:skill.x+42,y:skill.y-7})])
  await page.locator('#m19Cancel').waitFor()
  await screen('casting')
  await touch('End')
  await page.locator('#m19Cancel').waitFor({state:'hidden'})
  await tap('#m19Attack')
  const c=await snapshot()
  assert(c.me.damageDone>a.me.damageDone)
  check('Target lock, aimed skill and basic attack',c.me.damageDone)
  await tap('#resume')
  await tap('#practice19');await tap('[data-practice="level"]')
  await tap('#practice19');await tap('[data-practice="unlimited"]')
  await tap('#shop')
  await tap('[data-equip-tab="active"]')
  await tap('[data-catalog]')
  const bought=await page.getAttribute('[data-buy]','data-buy')
  await tap('[data-buy]')
  await page.locator('[data-pocket="0"]:enabled').waitFor()
  await screen('store');await tap('#close')
  const d=await snapshot()
  assert.equal(d.me.items[0],bought)
  assert(d.me.level>=6&&d.state.freeCast)
  check('Training boosts and purchase',[d.me.level,d.state.freeCast,bought])
  await close()
}

for (const mode of ['lan','online'])cases[mode]=async(client,check)=>{
  const host=await client(false,'host-')
  const guest=await client(true,'guest-')
  const setup=async(c,name,team)=>{
    await c.tap('#'+mode)
    await c.where('#status.connected').waitFor()
    if(mode==='lan'){
      await c.page.fill('#name',name)
      if(c===guest)return
      await c.tap('#lanOptions')
    }
    await c.tap('[data-size="3"]')
    await c.tap('[data-team="'+team+'"]')
    await c.tap('[data-rules="fast"]')
    await c.page.fill('#name',name)
    await c.page.fill('#password','local-test')
    if(mode==='lan')await c.tap('#lanApply')
  }
  await setup(host,'Gió',0)
  await host.tap('#create')
  await host.where('#home.lobby').waitFor()
  const {code}=await host.storage('session')
  assert(code)
  await host.page.selectOption('select[data-slot="1"]','4')
  await host.page.waitForFunction(()=>document.querySelector('select[data-slot="1"]')?.value==='4')
  await setup(guest,'Lửa',1)
  if(mode==='lan'){
    await guest.tap('[data-room="'+code+'"]')
    await guest.page.fill('#lanKey','local-test')
    await guest.tap('#lanUnlock button')
  }else{
    await guest.page.fill('#code',code)
    await guest.tap('#join')
  }
  await guest.where('#home.lobby').waitFor()
  await host.page.fill('#message19','Gặp nhau đường giữa')
  await host.tap('#talk19 button')
  await guest.page.locator('#history19').getByText('Gặp nhau đường giữa',{exact:false}).waitFor()
  check('Lobby chat')
  await guest.tap('#ready')
  await guest.page.waitForFunction(()=>document.querySelector('#ready')?.textContent.includes('Hủy'))
  await host.screen('lobby')
  await guest.screen('lobby')
  await host.tap('#start')
  await Promise.all([host.play(),guest.play()])
  await host.tap('#scores')
  const rows=host.page.locator('#board .rankRow')
  assert.equal(await rows.count(),6)
  const players=await rows.allTextContents()
  for(const name of ['Lửa','Gió'])assert(players.some(row=>row.includes(name)))
  check('Two players and four bots',players.length)
  await host.tap('#close')
  const before=await guest.where('.stats strong').textContent()
  assert(before)
  await guest.page.reload()
  await guest.tap('#rejoin')
  await guest.play()
  assert.equal(before,await guest.where('.stats strong').textContent())
  check('Rejoin on mobile viewport',before)
  await guest.screen('rejoined')
  await host.tap('#orders');await host.tap('[data-order="follow"]')
  await host.close()
}

const run=cli.length?cli:Object.keys(cases)
for(const key of run)assert(cases[key],'Unknown test '+key)
async function runSuite({url}){
  const browser=await chromium()
  try{
    for(const key of run)await exercise(browser,url,key,cases[key])
  }finally{await browser.close()}
}
for(let attempt=0;attempt<3;attempt++){
  try{
    await withServer(runSuite)
    break
  }catch(err){
    if(results.length||attempt===2||!err.message.startsWith('Temporary server was not ready'))throw err
    console.warn('Retrying temporary server start')
  }
}
if(label==='suite')await save(name+'suite',{tests:results.map(({test,pass,durationMs})=>({test,pass,durationMs}))})
if(results.some(r=>!r.pass))process.exitCode=1
