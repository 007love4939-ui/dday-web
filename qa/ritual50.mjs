import {chromium,watch,shot,save} from './fixture.mjs'
import {createServer} from '../server.mjs'
import assert from 'node:assert/strict'
import {createGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'

const server=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
const browser=await chromium()
try{
  const url='http://127.0.0.1:'+(await server.listen()).port
  const page=await browser.newPage({viewport:{width:1080,height:640},deviceScaleFactor:1})
  const issues=await watch(page),pictures=[]
  page.setDefaultTimeout(90000)
  await page.route(url+'/preview-ritual',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body style="margin:0;overflow:hidden"><canvas id="scene" style="position:absolute;inset:0;width:100vw;height:100vh"></canvas></body>'}))
  await page.goto(url+'/preview-ritual')
  const s=createGame({rules:'classic',size:1,seed:11,fog:false,slots:[0,1].map(team=>({id:team*5,team,hero:HEROES.find(u=>u.team===team).id,bot:false}))})
  // Skip earlier waves and keep the native middle defenses until the blast.
  Object.assign(s,{time:1919.9,phase:9,special:11,nextRegular:2100,nextWave:2100,nextIncome:2100,tithe:true,ritual50:1})
  await page.evaluate(async s=>{
    const {createRenderer}=await import('./renderer.js')
    const {step}=await import('./sim.js')
    const {sites50}=await import('./ritual50.js')
    const view=createRenderer(document.getElementById('scene'))
    view.quality('high')
    window.frame50=async(time,team,zoom=1)=>{
      if(time>s.time)step(s,time-s.time)
      const target=sites50[team]
      if(target)view.focus(target.x,target.y+125)
      else if(team===2)view.focus(170,-1770)
      if(zoom!==1)view.zoom(zoom)
      for(let i=0;i<7;i++){
        view.render(s,0,.04)
        if(i===0||i===4)await view.ready()
        await new Promise(requestAnimationFrame)
      }
      return {triangles:view.stats().triangles,cam:view.camera(),phase:s.ritual50,models:view.stats().models,
        giants:s.units.filter(u=>u.giant50).map(u=>[u.name,u.hp,u.x,u.y,u.target])}
    }
  },s)
  for(const [label,time,team,zoom] of [
    ['',1919.9,-1,1],['warning',1921.5,-1,1],['blast',1922.45,-1,1],
    ['uther',1928,0,1.55],['tichondrius',1928,1,1],['mid',1940,2,1]
  ]){
    const result=await page.evaluate(args=>window.frame50(...args),[time,team,zoom])
    console.log(label,result.phase,result.triangles,Math.round(result.cam.x),result.giants.map(u=>[u[0],Math.round(u[2]),u[4]]))
    assert.ok(result.triangles>1000)
    if(label==='warning')assert.ok(Math.abs(result.cam.x+2240)<5)
    if(time>=1922)assert.equal(result.giants.length,2)
    if(label)pictures.push(await shot(page,'ritual50-'+label))
  }
  await save('ritual50-browser',{pictures,issues})
  assert.deepEqual(issues,[])
}finally{await browser.close();await server.close()}
