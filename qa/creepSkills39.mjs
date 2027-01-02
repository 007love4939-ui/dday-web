import {chromium,watch} from './fixture.mjs'
import {createGame,step} from '../public/sim.js'
import {applyClassicUnit} from '../public/events19.js'
import {createServer} from '../server.mjs'
import assert from 'node:assert/strict'
const app=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
const browser=await chromium()
try{
 const url='http://127.0.0.1:'+(await app.listen()).port+'/'
 for(const [name,width,height] of [['pc',1200,740],['mobile',844,390]]){
  const page=await browser.newPage({viewport:{width,height}})
  const issues=await watch(page)
  const state=createGame({rules:'classic',size:1,seed:77,fog:false,slots:[{id:0,hero:'Hmkg',team:0,name:'Muradin'},{id:5,hero:'Ulic',team:1,name:'Lich'}]})
  const [a,b]=state.units.filter(u=>u.kind==='hero')
  for(const [h,x] of [[a,-260],[b,320]])Object.assign(h,{x,y:-1930,mode:'stop',bot:false,auto:false,spawnUntil:0})
  state.nextWave=state.nextRegular=120
  for(const [code,team,x,y] of [['ntks',0,-400,-1790],['hfoo',0,-120,-1790],['nsgb',0,-75,-2115],['n00W',1,270,-1750],['n00U',1,55,-2115],['ugho',1,60,-1805]]){
    const unit=applyClassicUnit(state,{kind:'creep',team,x,y,code,id:++state.uid,lane:1,mode:'guard',attackAt:0,scanAt:0,facing:team?Math.PI:0,stun:0,anim:'stand',target:0})
    if(code==='ugho')unit.hp/=2
    state.units.push(unit)
  }
  step(state,.05)
  await page.addInitScript(state=>{
    localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
    localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low'}))
    const draw=CanvasRenderingContext2D.prototype.fillText
    window.casts=[]
    CanvasRenderingContext2D.prototype.fillText=function(s,...args){
      if(/Sóng hồi máu|Dậm sét|Địa chấn|Nội hỏa|Sét choáng|Làm chậm/.test(s)&&!casts.includes(s))casts.push(s)
      return draw.call(this,s,...args)
    }
  },state)
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.locator('#resume').click({timeout:30000})
  await page.waitForFunction(()=>casts.length>=2,null,{timeout:50000}).catch(()=>{})
  await page.screenshot({path:'qa/results/v39-'+name+'.png'})
  console.log(name,await page.title(),await page.evaluate(()=>casts),issues.slice(0,5))
  assert.equal(issues.length,0)
  assert.ok(await page.evaluate(()=>casts.length)>0)
  await page.close()
 }
}finally{await browser.close();await app.close()}
