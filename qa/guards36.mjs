import {chromium,watch,shot,save} from './fixture.mjs'
import {createServer} from '../server.mjs'
import assert from 'node:assert/strict'
import {createGame} from '../public/sim.js'

const server=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
const browser=await chromium()
try{
  const url='http://127.0.0.1:'+(await server.listen()).port
  const page=await browser.newPage({viewport:{width:1060,height:620},deviceScaleFactor:1})
  const issues=await watch(page),pictures=[]
  page.setDefaultTimeout(90000)
  await page.route(url+'/preview36',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><title>DDay V39</title><link rel="icon" href="data:,"></head><body style="margin:0;overflow:hidden"></body></html>'}))
  await page.goto(url+'/preview36')
  assert.match(await page.title(),/V39$/)
  const s=createGame({rules:'classic',size:1,seed:11,fog:false})
  // Use the production renderer on a bare stage to inspect world-space scales.
  await page.evaluate(async s=>{
    document.body.innerHTML='<canvas id="view36" style="position:absolute;inset:0;width:100vw;height:100vh"></canvas>'
    const {createRenderer}=await import('./renderer.js')
    const view=createRenderer(document.querySelector('#view36'))
    view.quality('high')
    view.zoom(2.15)
    window.frame36=async(team)=>{
      const group=structuredClone(s)
      const g=group.units.find(u=>u.commander&&u.team===team)
      const units=[]
      if(g)view.focus(g.x+(team?-130:130),g.y+70)
      else{
        view.focus(0,-1870)
        const line=[['hfoo','h005','earc','e001','hkni','h007'],['ugho','u002','ohun','o003','uabo','u004']]
        for(let t=0;t<2;t++)line[t].forEach((mapCode,i)=>{
          const code=i%2&&i!==1?line[t][i-1]:mapCode
          units.push({id:group.uid+units.length+1,x:(i-2.5)*202,y:t?-2070:-1720,kind:'creep',code,mapCode,team:t,regular:true,hp:100,maxHp:100,anim:'stand',facing:t?2.25:-.85})
        })
        group.units=units
      }
      for(let i=0;i<8;i++){
        view.render(group,-1,.04)
        if(i===0||i===5)await view.ready()
        await new Promise(requestAnimationFrame)
      }
      return {stats:view.stats(),camera:view.camera(),point:g&&view.project(g.x,g.y)}
    }
  },s)
  for(const [i,label] of ['uther','tichondrius','troops'].entries()){
    const result=await page.evaluate(i=>window.frame36(i),i)
    console.log(label,JSON.stringify(result))
    assert.ok(result.stats.triangles>1000)
    if(result.point)assert.ok(result.point.x>120&&result.point.x<950)
    pictures.push(await shot(page,'v36-'+label))
  }
  await save('v36-browser',{pictures,issues})
  assert.deepEqual(issues,[])
}finally{await browser.close();await server.close()}
