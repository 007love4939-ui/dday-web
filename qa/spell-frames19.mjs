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
   v.quality('medium')
   window.warm=(await import('/classicSpells.js')).warmSpells
   const frame=window.frame=(dt=.06)=>{s.time+=dt;v.render(s,0,dt)}
   frame()
   await v.ready()
   frame()
   window.cast=async(id,n,steps)=>{
     await warm([id])
     s.time+=.05
     s.events=[{id:n,t:s.time,x:290,y:-1850,team:0,source:1,target:2,fromX:-50,fromY:-2040,kind:'skill',skillId:id}]
     for(let i=0;i<=steps;i++)frame()
     const gl=document.querySelector('canvas').getContext('webgl2')
     return [v.stats().spells,gl.getError()]
   }
   return v.stats()
 })
 console.log('ready',before)
 let serial=0
 for(const id of ['AHtc','AUfn','AHtb','AHbz','A005','A07M','A033','AOcl','AHab','AEbl','AHfs','AUim']){
   await page.evaluate(()=>{state.time=0;state.events=[];frame()})
   const stats=await page.evaluate(async args=>{
     const [id,n]=args
     await warm([id])
     const s=state,v=view,c=document.querySelector('canvas')
     const result=[]
     const pos=v.project(id==='AHtc'||id==='AHab'?-50:290,id==='AHtc'||id==='AHab'?-2040:-1850)
     const off=document.createElement('canvas');off.width=365;off.height=294
     const ctx=off.getContext('2d')
     for(let i=0;i<=32;i++){
       if(i===0)await cast(id,n,0)
       else frame(.06)
       if(![1,3,6,10,14,19,24,32].includes(i))continue
       for(const el of document.querySelectorAll('canvas')){
          const scale=el.width/1200
          ctx.drawImage(el,(pos.x-182)*scale,(pos.y-184)*scale,365*scale,294*scale,0,0,365,294)
       }
       result.push(off.toDataURL('image/jpeg',.93).split(',')[1])
     }
     return result
   },[id,++serial])
   const {writeFile}=await import('node:fs/promises')
   for(let j=0;j<stats.length;j++)await writeFile(resolve(root,'qa/results/timeline-'+id+'-'+j+'.jpg'),Buffer.from(stats[j],'base64'))
   console.log('captured',id)
 }
 assert.deepEqual(errors,[])
 await page.evaluate(()=>view.dispose())
}finally{await browser.close()}
