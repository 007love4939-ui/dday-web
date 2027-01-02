import {chromium,watch,shot,withServer,save} from './fixture.mjs'
import {createGame} from '../public/sim.js'
import assert from 'node:assert/strict'

const browser=await chromium()
const report=[]
try{
 await withServer(async({url})=>{
  for(const [hour,period,delay] of [[90,'day',0],[225,'night',0],[171,'day',20]]){
   const s=createGame({rules:'classic',size:1,seed:37,fog:true,slots:[{id:0,hero:'Hmkg',team:0,name:'Muradin'},{id:5,hero:'Udre',team:1,name:'Dreadlord'}]})
   const [h,b]=s.units.filter(u=>u.kind==='hero')
   Object.assign(h,{x:0,y:-1952,mode:'stop',bot:false,auto:false,spawnUntil:0})
   Object.assign(b,{x:1030,y:-1952,mode:'stop',bot:false,auto:false,spawnUntil:0})
   Object.assign(s,{time:hour,nextIncome:hour+1,dayDelay41:delay,nextWave:hour+16,nextRegular:hour+39})
   const page=await browser.newPage({viewport:delay?{width:360,height:740}:{width:1152,height:648},hasTouch:true})
   const issues=await watch(page)
   try{
    page.setDefaultTimeout(75000)
    await page.addInitScript(state=>{
     localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
     localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low'}))
     localStorage.setItem('judgement.touch.v24',JSON.stringify({mode:'moba'}))
    },s)
    await page.goto(url)
    await page.click('#resume')
    await page.waitForFunction(()=>document.querySelector('#loading')?.hidden&&document.querySelector('#timer')?.dataset.sun)
    await page.waitForFunction(t=>{
     const timer=document.querySelector('#timer')
     return timer.textContent.split(':').reduce((a,b)=>a*60+Number(b),0)>=t+1
    },hour)
    const result=await page.locator('#timer').evaluate(el=>({state:el.dataset.sun,clock:el.textContent,title:el.title,width:el.offsetWidth,content:el.scrollWidth}))
    assert.equal(result.state,period)
    assert.ok(result.content<=result.width+1)
    report.push({...result,...await shot(page,'v45-'+(delay?'held':period))})
    console.log(report.at(-1))
    assert.deepEqual(issues,[])
   }finally{await page.close()}
  }
 })
 await save('daylight45',report)
}finally{await browser.close()}
