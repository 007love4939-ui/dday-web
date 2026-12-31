import { withServer, watch, chromium, shot, save } from './fixture.mjs'
import assert from 'node:assert/strict'
const reports=[]
async function match(browser, url, mode) {
  const host=await browser.newPage({viewport:{width:1280,height:720}})
  const phone=await browser.newPage({viewport:{width:860,height:390},isMobile:true,hasTouch:true})
  const report={mode,issues:[await watch(host),await watch(phone)],screens:[]}
  reports.push(report)
  for(const p of [host,phone])p.setDefaultTimeout(45000)
  const click=(p,key)=>p===host?p.locator(key).first().click():p.locator(key).first().tap()
  const player=async (p,name,team)=>{
    await p.goto(url)
    await click(p,'#'+mode)
    await p.locator('#status.connected').waitFor()
    if(mode==='lan'){
      await p.fill('#name',name)
      if(p===phone)return
      await click(p,'#lanOptions')
    }
    await click(p,'[data-size="3"]')
    await click(p,'[data-team="'+team+'"]')
    await p.fill('#name',name)
    await p.fill('#password','qa-local-example')
    if(mode==='lan')await click(p,'#lanApply')
  }
  const collect=async(p,tag)=>report.screens.push(await shot(p,mode+'-'+tag))
  const waitPlaying=async p=>{
    await p.locator('#hud #scores').waitFor()
    await p.locator('#loading').waitFor({state:'hidden',timeout:55000})
    await p.waitForFunction(()=>document.querySelector('#timer')?.textContent!=='00:00')
  }
  try{
    await player(host,'Gió',0)
    await click(host,'#create')
    await host.locator('#home.lobby').waitFor()
    const code=await host.evaluate(()=>JSON.parse(localStorage.getItem('dday24:session')).code)
    assert.ok(code)
    await host.selectOption('select[data-slot="1"]','3')
    await host.waitForFunction(()=>document.querySelector('select[data-slot="1"]').closest('.seat').querySelector('img')!==null)
    await player(phone,'Lửa',1)
    if(mode==='lan'){
      await click(phone,'[data-room="'+code+'"]')
      await phone.fill('#lanKey','qa-local-example')
      await click(phone,'#lanUnlock button')
    }else{
      await phone.fill('#code',code)
      await click(phone,'#join')
    }
    await phone.locator('#home.lobby').waitFor()
    await click(phone,'#ready')
    await phone.waitForFunction(()=>document.querySelector('#ready').textContent.includes('Hủy'))
    await collect(phone,'guest')
    await collect(host,'host')
    await click(host,'#start')
    await Promise.all([host,phone].map(waitPlaying))
    await click(phone,'#scores')
    assert.equal(await phone.locator('#board .rankRow').count(),6)
    assert.equal(await phone.locator('#board .gear34').count(),36)
    assert.equal(await phone.locator('#speed').count(),0)
    await collect(phone,'scores')
    await click(phone,'#close')
    const heroName=await phone.locator('.stats strong').textContent()
    assert.ok(heroName)
    await phone.reload()
    await click(phone,'#rejoin')
    await waitPlaying(phone)
    assert.equal(await phone.locator('.stats strong').textContent(),heroName)
    report.restored=heroName
    await click(phone,'#orders')
    await click(phone,'[data-order="follow"]')
    await collect(phone,'rejoined')
    await click(host,'#menu')
    assert.equal(await host.locator('#save').count(),0)
    await click(host,'#quit')
    await click(host,'#exit')
    await host.locator('#home.multi').waitFor()
    report.pass=report.issues.flat().length===0
    assert.deepEqual(report.issues.flat(),[])
  }catch(e){
    report.failure=e.message
    console.error(e.message)
    for(const [n,p] of [['host',host],['guest',phone]]){
      console.error(n,(await p.locator('body').innerText()).slice(0,720))
      await collect(p,n+'-failure').catch(()=>{})
    }
  }finally{
    await Promise.all([host.close(),phone.close()])
    console.log(JSON.stringify(report))
    await save('room-browser',reports)
  }
}
await withServer(async({url,onLan})=>{
  const b=await chromium()
  try{
    for(const mode of process.argv.length>2?process.argv.slice(2):['lan','online'])await match(b,mode==='lan'?(onLan||url):url,mode)
  }finally{await b.close()}
},{lan:true})
assert(reports.every(r=>r.pass))
