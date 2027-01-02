// Exercise a legacy Solo save through the touch UI. All storage is in the test browser.
import {chromium,watch} from './fixture.mjs'
import {createServer} from '../server.mjs'
import {createGame,step,command} from '../public/sim.js'
import assert from 'node:assert/strict'

const host='127.0.0.1'
const local=createServer({host,discovery:false,accountFile:false,rankFile:':memory:',rankURL:''})
const url='http://'+host+':'+(await local.listen(0,host)).port
const browser=await chromium()
try{
  const page=await browser.newPage({viewport:{width:1280,height:576},hasTouch:true})
  page.setDefaultTimeout(65000)
  const issues=await watch(page)
  const state=createGame({rules:'classic',size:1,seed:2113,slots:[
    {team:0,id:0,hero:'H002',name:'Duke',bot:false},{team:1,id:5,hero:'Uear',bot:false}
  ]})
  step(state,61)
  const hero=state.units.find(u=>u.kind==='hero'&&u.slot===0)
  const creep=state.units.find(u=>u.code==='ugho'&&u.lane===1)
  state.units=state.units.filter(u=>u.kind!=='creep'||u===creep)
  Object.assign(creep,{x:160,y:-1952,waypoint:3,scanAt:0,target:0,formation:0})
  delete creep.route
  Object.assign(hero,{x:495,y:-1952,mode:'stop',target:0,speed:280})
  delete state.laneChase50
  assert.equal(command(state,0,{type:'move',x:2850,y:-1952}),undefined)
  step(state,.5)
  assert.equal(creep.target,hero.id)
  console.log('Saved before patch',state.time,hero.x,creep.x,creep.target)
  await page.addInitScript(state=>{
    localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
    localStorage.setItem('dday24:settings',JSON.stringify({muted:true,quality:'low'}))
  },state)
  await page.goto(url,{waitUntil:'domcontentloaded'})
  const tap=id=>page.locator('#'+id).first().tap()
  await page.waitForSelector('#start')
  await tap('resume')
  await page.waitForFunction(()=>document.querySelector('#loading')?.hidden&&document.querySelector('#timer')?.textContent>='01:07'&&document.querySelector('#auto'),null,{timeout:90000})
  await tap('menu')
  await tap('save')
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dday24:solo')).state)
  const c=saved.units.find(u=>u.id===creep.id),h=saved.units.find(u=>u.id===hero.id)
  console.log('After resume and save',saved.time,h.x,c.x,c.target,c.waypoint)
  assert.ok(saved.laneChase50)
  assert.ok(h.x>1700 && c.x<160 && c.waypoint>3)
  assert.notEqual(c.target,h.id)
  assert.deepEqual(issues,[])
  console.log('PASS Old solo save resumed with the lane pursuit update')
}finally{
  await browser.close()
  await local.close()
}
