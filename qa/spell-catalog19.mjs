import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root,chromium,watch,save,withServer,shot} from './fixture.mjs'
import {art,specs,beams} from '../public/spellArt.js'
import {HEROES} from '../public/data.js'
import {spellPlan} from '../public/classicSpells.js'
import {access,readFile} from 'node:fs/promises'
const ids=new Set(HEROES.flatMap(h=>h.skills.map(d=>d.id)))
const dir=join(root,'public/assets/spells')
const missed=[],unused=new Set(Object.keys(specs))
for(const id of ids){
  const e={id:1,kind:'skill',skillId:id,x:240,y:0,fromX:0,fromY:0,source:1,target:2,team:0}
  for(const preview of [false,true]){
    const plan=spellPlan(e,[],preview)
    if(!plan.length)missed.push(id)
    for(const job of plan){
      if(job.name)unused.delete(job.name)
      assert.ok(specs[job.name]||beams[job.beam],id)
      assert.ok(Number.isFinite(job.x+job.y+job.delay+job.life+job.z)&&job.life>0,id)
    }
  }
}
console.log('IDs',ids.size,'empty plans',missed,'unused models',[...unused])
assert.deepEqual(missed,[])
for(const [name,m] of Object.entries(specs)){
 const bytes=await readFile(join(dir,name+'.mdx'))
 assert.equal(bytes.toString('ascii',0,4),'MDLX')
 for(const t of Object.values(m.tex))await access(join(dir,t+'.png'))
}
for(const name of Object.values(beams))await access(join(dir,name+'.png'))
await withServer(async ctx=>{
 const browser=await chromium()
 try{
  const page=await browser.newPage({viewport:{width:930,height:580}})
  const errors=await watch(page)
  page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,230))})
  page.on('pageerror',e=>console.log(e.message))
  const address=ctx.url||ctx
  await page.route(address+'/view-spells',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><html><link rel="icon" href="data:,"><body style="margin:0;background:#26404b"><canvas width="640" height="480"></canvas><canvas id="overlay" width="640" height="480" style="position:absolute;left:0;top:0"></canvas></body></html>'}))
  await page.goto(address+'/view-spells')
  const stats=await page.evaluate(async()=>{
    const T=await import('/vendor/three.js')
    const {art,specs}=await import('/spellArt.js')
    const {warmSpells,createSpellLayer}=await import('/classicSpells.js')
    const canvas=document.querySelector('canvas'),ctx=document.querySelector('#overlay').getContext('2d')
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false})
    const gl=renderer.getContext(),scene=new T.Scene()
    const camera=new T.OrthographicCamera(-370,370,280,-280,1,2400)
    camera.position.set(0,550,700);camera.lookAt(0,95,0)
    const spells=createSpellLayer(renderer,{preview:true})
    const project=(x,y,z)=>{const p=new T.Vector3(x,z,-y).project(camera);return {x:320*(1+p.x),y:240*(1-p.y)}}
    const ids=Object.keys(art),issues=[],seen=new Set()
    let now=0
    for(let i=0;i<ids.length;i+=20)await warmSpells(ids.slice(i,i+20))
    for(const [i,id] of ids.entries()){
      const e={id:i+1,skillId:id,kind:'skill',team:0,x:170,y:20,fromX:-90,fromY:-20,source:1,target:2}
      const before=spells.stats().draws
      const handled=spells.cast(e,[],now)
      for(const dt of [.028,.18,.21,.24]){
        now+=dt
        renderer.render(scene,camera)
        ctx.clearRect(0,0,640,480)
        spells.frame(camera,ctx,[],now,()=>0,project,.85)
        spells.stats().models.forEach(n=>seen.add(n))
        const err=gl.getError()
        if(err)issues.push([id,err])
      }
      if(!handled||spells.stats().draws<=before)issues.push([id,'no draws'])
    }
    now+=18
    spells.frame(camera,ctx,[],now,()=>0,project,.85)
    const stats=spells.stats()
    spells.dispose();renderer.dispose()
    return {ids:ids.length,modelCount:Object.keys(specs).length,seen:seen.size,issues,...stats}
  })
  console.log(JSON.stringify(stats),errors)
  await save('spell-catalog19',{...stats,errors,unused:[...unused]})
  assert.deepEqual(stats.failed,[])
  assert.deepEqual(stats.issues,[])
  assert.equal(stats.active,0)
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})
