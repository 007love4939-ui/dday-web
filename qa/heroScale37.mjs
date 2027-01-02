import {chromium,watch,shot,save} from './fixture.mjs'
import {createServer} from '../server.mjs'
import {createGame} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {heroScale37} from '../public/heroScale37.js'
import assert from 'node:assert/strict'

const server=createServer({host:'127.0.0.1',port:0,accountFile:false,discovery:false})
const browser=await chromium()
try{
  const url='http://127.0.0.1:'+(await server.listen()).port
  const page=await browser.newPage({viewport:{width:1200,height:660},hasTouch:true,deviceScaleFactor:1})
  const issues=await watch(page),pictures=[]
  page.setDefaultTimeout(110000)
  await page.route(url+'/preview37',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><title>DDay V37</title><link rel="icon" href="data:,"></head><body style="margin:0;overflow:hidden"><canvas id="view" style="position:absolute;inset:0;width:100vw;height:100vh"></canvas></body></html>'}))
  await page.goto(url+'/preview37')
  const results=await page.evaluate(async heroes=>{
    const {createModels}=await import('./models.js')
    const models=createModels({compact:true}),items=[]
    try{
      for(let i=0;i<heroes.length;i+=6){
        items.push(...await Promise.all(heroes.slice(i,i+6).map(async ({id:code,team})=>{
          const g=models.make({kind:'hero',code,id:items.length+1,team})
          if(!await g.userData.ready)throw Error(code)
          g.userData.animate('stand',1,.04)
          const {bodyHeight,hitRadius}=g.userData
          const mesh=g.children.find(m=>m.customDepthMaterial)
          const result={code,scale:mesh.scale.toArray(),bodyHeight,hitRadius,shadow:g.children[0].scale.x}
          g.userData.release()
          return result
        })))
      }
      return items
    }finally{models.dispose()}
  },HEROES.map(({id,team})=>({id,team})))
  assert.equal(results.length,78)
  for(const {code,scale,bodyHeight,hitRadius,shadow} of results){
    assert.deepEqual(scale,Array(3).fill(heroScale37[code]),code)
    assert.ok(bodyHeight>0&&hitRadius>=40&&hitRadius<=155&&shadow===hitRadius*2.25,code)
  }
  console.log('Verified '+results.length+' loaded heroes, health bar dimensions and shadows')
  const heroes=HEROES.map(({id:code,team,name},index)=>{
    const s=createGame({rules:'classic',size:1,seed:11,fog:false,slots:[{team,hero:code,id:team*5,name}]})
    const unit=s.units.find(u=>u.kind==='hero')
    assert.equal(unit.code,code)
    return {...unit,id:1000+index,name,slot:100+index}
  })
  const group=createGame({rules:'classic',size:1,seed:11,fog:false})
  await page.evaluate(async ({s,heroes})=>{
    const {createRenderer}=await import('./renderer.js')
    const view=createRenderer(document.querySelector('#view'),{onPick:p=>{window.picked37=p.target;return false}})
    view.quality('high')
    view.zoom(1.8)

    view.focus(0,-1870)
    window.frame37=async codes=>{
      const units=codes.map((code,i)=>{
        const unit=heroes.find(h=>h.code===code)
        return {...unit,x:(i%5-2)*258,y:i<5?-1690:-2080,anim:'stand',facing:-1.1}
      })
      const state={...s,units,events:[]}
      for(let i=0;i<(codes[0]==='Hmkg'?12:5);i++){
        view.render(state,-1,.04)
        if(i===0||i===3)await view.ready()
        await new Promise(requestAnimationFrame)
      }
      return {stats:view.stats(),camera:view.camera(),points:units.map(u=>view.project(u.x,u.y))}
    }
  },{s:group,heroes})
  const rows=[["Hmkg","Hamg","H00E","H00C","E004","Uear","Nbrn","Nman","U001","O00L"],["Emoo","E00E","H014","H00S","H002","H008","H001","E000","Eill","H003"],["Hlgr","Nfir","HC05","E00K","Hblm","E00J","Npbm","Hart","Hjai","H00O"],["N02G","H00D","H00A","H00H","Hvwd","Eevi","Emfr","H00U","H015","O00K"],["H011","Hpal","E005","H004","Ulic","Harf","O001","U005","U000","Otcc"],["N025","Oshd","N022","N023","O00I","U00B","Ocbh","Uktl","N00C","N00N"],["H00P","O00H","O00C","O00B","H00B","O004","Uwar","Udre","Othr","Opgh"],["Ogld","Nalc","N011","Otch","N00M","E008","N002","N000"]]
  for(const [i,codes] of rows.entries()){
    const frame=await page.evaluate(codes=>window.frame37(codes),codes)
    console.log('Group',i+1,codes.join(' '))
    assert.ok(frame.stats.triangles>1000)
    assert.equal(frame.stats.visible,codes.length)
    pictures.push(await shot(page,'v37-heroes-'+(i+1)))
    for(const [k,point] of frame.points.entries()){
      const code=codes[k]
      const id=heroes.find(h=>h.code===code).id
      const y=point.y-results.find(u=>u.code===code).bodyHeight*.24
      await page.evaluate(()=>window.picked37=null)
      await page.mouse.click(point.x,y)
      assert.equal(await page.evaluate(()=>window.picked37),id,code+' click')
      if(k===0){
        await page.evaluate(()=>window.picked37=null)
        await page.touchscreen.tap(point.x,y)
        assert.equal(await page.evaluate(()=>window.picked37),id,code+' tap')
      }
    }
  }
  await save('v37-browser',{pictures,issues,results,rows,clicks:rows.flat().length,taps:rows.length})
  assert.deepEqual(issues,[])
}finally{await browser.close();await server.close()}
