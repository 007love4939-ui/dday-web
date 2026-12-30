// Check a genuine XP award through combat in Classic. Start one XP below the threshold.
import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:1080,height:640}})
  const errors=await watch(page)
  page.setDefaultTimeout(55000)
  try{
   await page.route(url+'/',route=>route.fulfill({status:200,contentType:'text/html',body:'<body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas></body>'}))
   await page.goto(url+'/')
   const data=await page.evaluate(async()=>{
     const {createRenderer}=await import('./renderer.js')
     const {createGame,step,command}=await import('./sim.js')
     const {teamView}=await import('./vision22.js')
     const s=createGame({rules:'classic',fog:true,size:1,slots:[{team:0,id:0,hero:'Hmkg',bot:false},{team:1,id:5,hero:'Uear',bot:false}],seed:54})
     const h=s.units.find(u=>u.kind==='hero'&&u.slot===0)
     const rival=s.units.find(u=>u.kind==='hero'&&u.team===1)
     Object.assign(h,{x:-80,y:-1960,xp:h.nextXp-1,name:'Muradin',auto:true,attackAt:0,damage:900})
     Object.assign(rival,{x:5,y:-1960,hp:1,auto:false,stun:10,attackAt:100,invulnerable:false})
     const view=window.view=createRenderer(document.querySelector('canvas'))
     view.quality('high')
     const frame=dt=>{view.render(teamView(s,0),0,dt);return view.stats().spells}
     frame(.05)
     await view.ready()
     const before=frame(.05)
     const start=h.level,xp=h.xp
     const message=command(s,0,{type:'attack',target:rival.id,x:rival.x,y:rival.y})
     for(let i=0;i<160&&h.level===start;i++)step(s,.05)
     const gained=frame(.05)
     frame(.2)
     const peak=frame(.23)
     return {start,xp,level:h.level,kills:h.kills,hp:rival.hp,elapsed:s.time,message,prior:before.models,models:peak.models,draws:peak.draws-gained.draws,failed:peak.failed}
   })
   console.log('Classic',JSON.stringify(data))
   assert.equal(data.start,1)
   assert.ok(data.kills>=1&&data.level>data.start)
   assert.ok(!data.prior.includes('levelupcaster')&&data.models.includes('levelupcaster')&&data.draws>0)
   assert.deepEqual(data.failed,[])
   const preview=await shot(page,'level24-classic')
   await page.evaluate(()=>view.dispose())
   assert.deepEqual(errors,[])
   await save('level24-classic',{...data,preview,errors})
  }finally{await page.close()}
 })
}finally{await browser.close()}
