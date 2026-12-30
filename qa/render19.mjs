// Exercise exact shipped assets in an isolated scene independent of lobby state and network.
import assert from 'node:assert/strict'
import {resolve,sep} from 'node:path'
import {chromium,watch,shot,save,root} from './fixture.mjs'
const browser=await chromium()
try{
 const page=await browser.newPage({viewport:{width:1200,height:680}})
 const errors=await watch(page)
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,700))})
 page.on('pageerror',e=>console.error(e))
 const pub=resolve(root,'public')
 await page.route('http://render.test/**',async route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas></body>'})
   const file=resolve(pub,'.'+decodeURIComponent(path))
   if(!file.startsWith(pub+sep))return route.abort()
   await route.fulfill({path:file}).catch(err=>{console.error(err.message);return route.abort()})
 })
 await page.goto('http://render.test/')
 const before=await page.evaluate(async()=>{
   const {createRenderer}=await import('/renderer.js')
   const units=[
    ['hero',0,'Hmkg',-50,-2040],['hero',1,'Uear',290,-1850],
    ['creep',0,'hfoo',-340,-2090],['creep',1,'ugho',420,-2115],
    ['creep',0,'hrif',-370,-1840],['creep',1,'uskm',480,-1760],
    ['creep',0,'hfoo',-520,-1930],['creep',1,'ugho',610,-1950]
   ].map(([kind,team,code,x,y],i)=>({
     id:i+1,x,y,hp:854,maxHp:1000,team,kind,code,facing:team?Math.PI:0,slot:i===0?0:i===1?5:undefined,
     bot:true,name:code,anim:i<2?'attack':'walk',level:6,mp:300,maxMp:400
   }))
   const s=window.state={time:0,events:[],units,score:[0,0]}
   window.view=createRenderer(document.querySelector('canvas'),{onPick:p=>window.picked=p})
   const v=window.view
   v.quality('ultra')
   v.lock(2)
   v.aimPoint({x:290,y:-1850,range:800,radius:174})
   const frame=window.frame=(slot=0)=>{s.time+=.05;v.render(s,slot,.05)}
   frame()
   await v.ready()
   frame()
   frame()
   const p=v.project(-50,-2040)
   return {stats:v.stats(),p,unprojected:v.world(p.x,p.y)}
 })
 console.log('before',before)
 assert(before.stats.models?.active===8)
 assert(before.stats.shadows&&before.stats.shadowResolution===2048)
 assert(Math.hypot(before.unprojected.x+50,before.unprojected.y+2040)<1)
 const screens=[await shot(page,'render19-aim')]
 const high=await page.evaluate(async()=>{
   const v=window.view
   v.quality('high')
   v.aimPoint(null)
   v.lock(null)
   const s=window.state
   const u=s.units.pop()
   window.frame()
   s.units.push({...u,id:20,anim:'stand'})
   window.frame(5)
   await v.ready()
   window.frame(5)
   return v.stats()
 })
 console.log('high',high)
 assert.equal(high.models.reused,1)
 assert.equal(high.shadowResolution,1024)
 screens.push(await shot(page,'render19-high'))
 const low=await page.evaluate(()=>{
   const v=window.view
   v.quality('medium')
   window.frame(5)
   const medium=v.stats()
   v.quality('low')
   window.frame(5)
   window.frame(5)
   return {medium,low:v.stats()}
 })
 console.log('medium+low',low)
 assert.equal(low.low.shadows,false)
 assert(low.low.models.lods>0&&low.low.models.savedTriangles>0)
 assert(low.low.renderScale<before.stats.renderScale)
 assert(low.low.models.texturePixels<before.stats.models.texturePixels)
 screens.push(await shot(page,'render19-low'))
 await page.mouse.click(640,355)
 const info=await page.evaluate(()=>{
   const v=window.view
   const p=window.picked
   v.quality('auto')
   window.frame(0)
   const stats=v.stats()
   v.dispose()
   return {p,stats,end:v.stats().models,canvases:document.querySelectorAll('canvas').length}
 })
 console.log('end',info)
 assert(Number.isFinite(info.p.x+info.p.y))
 assert.equal(info.end.active+info.end.pooled+info.end.trackBytes,0)
 assert.equal(info.canvases,1)
 await save('render19',{before,high,...low,info,screens,errors})
 assert.deepEqual(errors,[])
}finally{await browser.close()}
