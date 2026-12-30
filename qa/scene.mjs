import {withServer,watch,chromium,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
await withServer(async({url})=>{
 const b=await chromium(), results=[]
 try{
  const p=await b.newPage({viewport:{width:1200,height:680}})
  const err=await watch(p)
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,240))})
  p.on('pageerror',e=>console.log(e))
  p.on('response',r=>{if(r.status()>=400)console.log('URL',r.url())})
  await p.route('**/__scene',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><title>Scene QA</title>'}))
  await p.goto(url+'/__scene')
  await p.evaluate(async()=>{
   document.documentElement.innerHTML='<head><link rel="icon" href="data:,"></head><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas></body>'
   const [{createGame,step},{createRenderer},{HEROES}]=await Promise.all(['sim','renderer','data'].map(t=>import('/'+t+'.js')))
   const slots=[0,1].flatMap(team=>HEROES.filter(h=>h.team===team).slice(0,3).map((h,i)=>({id:5*team+i,name:h.name,team,level:2,hero:h.id,bot:true})))
   let s=createGame({slots,size:3,rules:'classic',seed:123})
   const v=createRenderer(document.querySelector('canvas'),{onPick:p=>window.picked=p})
   window.v=v;window.s=s;window.step=step
   window.render=()=>v.render(s,0,.1)
   render()
  })
  for(const [name,dt,code] of [['spawn',0,()=>{}],['middle',23,()=>{window.v.focus(100,-1920);window.v.zoom(1.35)}],['top',2,()=>window.v.focus(0,580)],['dark',0,()=>window.v.focus(4310,-1970)]]){
   if(dt)await p.evaluate(t=>window.step(window.s,t),dt)
   await p.evaluate(code)
   await p.evaluate(()=>window.render())
   await p.evaluate(()=>window.v.ready())
   await p.evaluate(()=>{for(let i=0;i<5;i++)window.render()})
   results.push(await shot(p,'scene-'+name))
   console.log(name,await p.evaluate(()=>[window.v.camera(),window.s.units.length]))
  }
  await p.mouse.click(600,340)
  console.log('target',await p.evaluate(()=>window.picked))
  await p.evaluate(()=>window.v.dispose())
  console.log(err);await save('scene',{err,results})
  assert.deepEqual(err,[])
 }finally{await b.close()}
})
