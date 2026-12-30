// Drive the normal battle renderer at known animation ages for repeatable inspection.
import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
const report={frames:[]}
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:1080,height:640}})
  const errors=await watch(page)
  page.setDefaultTimeout(55000)
  page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('MDX'))errors.push(m.text())})
  try{
   await page.route(url+'/',route=>route.fulfill({status:200,contentType:'text/html',body:'<body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas></body>'}))
   await page.goto(url+'/')
   await page.evaluate(async()=>{
     const {createRenderer}=await import('./renderer.js')
     const {createGame,command}=await import('./sim.js')
     const game=window.game=createGame({rules:'training',size:1,slots:[{team:0,id:0,hero:'Hmkg'},{team:1,id:5,hero:'Uear',bot:true}],seed:54})
     const hero=window.hero=game.units.find(u=>u.kind==='hero'&&u.slot===0)
     const rival=window.rival=game.units.find(u=>u.kind==='hero'&&u.team===1)
     Object.assign(hero,{x:-80,y:-1960,name:'Muradin'})
     Object.assign(rival,{x:650,y:-1920,name:'Mục tiêu'})
     const view=window.view=createRenderer(document.querySelector('canvas'))
     view.quality('high')
     const frame=window.frame=(dt=.05)=>{game.time+=dt;view.render(game,0,dt);return view.stats().spells}
     frame()
     await view.ready()
     frame()
     window.gain=()=>command(game,0,{type:'training',option:'level'})
   })
   const frame=dt=>page.evaluate(dt=>frame(dt),dt)
   const contains=stats=>stats.models.includes('levelupcaster')
   assert.ok(!contains(await frame(.1)))
   await page.evaluate(()=>{gain();frame(.016)})
   for(const t of [.1,.25,.45,.65,.85,1.05,1.3,1.55,1.8]){
     const prev=report.frames.at(-1)?.t||0
     const stats=await frame(t-prev)
     assert.ok(contains(stats))
     assert.deepEqual(stats.failed,[])
     assert.equal(stats.active,1)
     const name='level24-frame-'+Math.round(t*100)
     await page.screenshot({path:'qa/results/'+name+'.png',clip:{x:335,y:38,width:410,height:367}})
     report.frames.push({name,t,draws:stats.draws})
   }
   assert.ok(!contains(await frame(.09)))
   await page.evaluate(()=>{gain();frame();hero.x+=135;frame(.16)})
   const moved=await frame(.24)
   assert.ok(contains(moved)&&moved.reused>0)
   report.moving=await shot(page,'level24-moving')
   await page.evaluate(()=>{view.resetTimeline();hero.level+=2})
   assert.ok(!contains(await frame(.1)))
   await page.evaluate(()=>{game.units=game.units.filter(u=>u!==rival);frame();rival.level++;game.units.push(rival)})
   assert.ok(!contains(await frame(.1)))
   await page.evaluate(()=>{view.quality('low');hero.level++;rival.level++;frame()})
   const shared=await frame(.24)
   assert.equal(shared.active,2)
   report.shared=await shot(page,'level24-shared')
   await page.evaluate(()=>{game.units=game.units.filter(u=>u!==rival)})
   assert.equal((await frame(.1)).active,1)
   await page.evaluate(()=>{hero.hp=0})
   assert.equal((await frame(.1)).active,0)
   await page.evaluate(()=>{view.dispose()})
   assert.deepEqual(errors,[])
   report.errors=errors
   console.log('Frame, movement, visibility, replay and shared XP checks passed')
   await save('level24-frames',report)
  }finally{await page.close()}
 })
}finally{await browser.close()}
