import assert from 'node:assert/strict'
import {chromium,withServer,shot,watch} from './fixture.mjs'
const browser=await chromium()
try{
 await withServer(async({url})=>{
  const p=await browser.newPage({viewport:{width:1280,height:740}})
  const issues=await watch(p)
  const requests=[]
  p.on('pageerror',e=>console.log('Page error',e))
  p.on('request',r=>{if(r.url().includes('/rank50/'))requests.push(r.url().split('/').pop())})
  p.setDefaultTimeout(9000)
  await p.goto(url)
  await p.locator('#openFame50').waitFor()
  await shot(p,'home50-real')
  await p.click('#openFame50')
  await p.waitForFunction(()=>document.querySelector('#modal')?.textContent.includes('10 trận')||document.querySelector('#modal')?.textContent.includes('Người chơi'))
  console.log('profile',await p.locator('#modal').innerText())
  await shot(p,'hall50-real')
  await p.click('[data-f50="account"]')
  await p.locator('.rankForm50').waitFor()
  await shot(p,'account50-real')
  await p.click('#close')
  await p.click('[data-rules="botbattle"]')
  await p.click('[data-pick50="1"]')
  await shot(p,'prediction50-real')
  console.log('reqs',requests)
  assert.equal(await p.getAttribute('[data-pick50="1"]','aria-pressed'),'true')
  for(const [width,height] of [[390,844],[844,390],[320,568]]){
    await p.setViewportSize({width,height})
    await shot(p,'bot-'+width+'-real')
    const button=p.locator('#openFame50')
    await button.click()
    await p.locator('#fame50').waitFor()
    await p.click('#close')
  }
  console.log('issues',issues)
  assert.deepEqual(issues,[])
  await p.close()
 })
}finally{await browser.close()}
